import { NextResponse } from 'next/server'
import { z } from 'zod'
import { WEEKLY, weeklyBySlug, weeklyPhase } from '@/content/weekly-exams'
import { normalizePhone, EG_MOBILE } from '@/lib/phone'
import { nameError, normalizeName } from '@/lib/name'
import { normalizeArabic } from '@/lib/arabic'
import { getUnitExamStore } from '@/lib/unit-exam-store'
import { deviceSummary, issuePass, netHash, newSeed, personalize, readPass } from '@/lib/unit-exam-server'
import { attemptOver, finishAttempt, previousExam, publicResult } from '@/lib/weekly-exam-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Enter one weekly exam, or come back to it.
 *
 * Same guarantees as the unit exam (api/unit-exam/start): the clock is written
 * here once, the paper never carries an answer, and the same name + number
 * returns the same attempt on any device. Two rules are added:
 *
 *  - Order: exam N opens for a number only after its exam N-1 is over.
 *  - An attempt that is over comes back as its result, not as the paper.
 */
const Student = z.object({
  name: z.string().max(120),
  phone: z.string().max(30),
  type: z.enum(['online', 'center', 'exam_only']),
  consent: z.boolean().optional(),
  accepted: z.literal(true),
})
const Body = z.union([
  z.object({ slug: z.string().max(20), token: z.string().min(10).max(2000) }),
  Student.extend({ slug: z.string().max(20) }),
])

const fail = (reason: string, message: string, status = 400) =>
  NextResponse.json({ ok: false, reason, message }, { status })

const same = (a: string, b: string) => {
  const f = (s: string) => normalizeArabic(normalizeName(s)).replace(/\s+/g, '')
  return f(a) === f(b)
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('bad_request', 'البيانات ناقصة. راجعها وجرّب تاني.')

  const exam = weeklyBySlug(parsed.data.slug)
  if (!exam) return fail('no_exam', 'الامتحان ده مش موجود.', 404)
  const now = Date.now()
  const phase = weeklyPhase(exam, now)
  if (phase === 'before') return fail('not_open', 'الامتحان ده لسه مفتحش.', 403)

  const store = getUnitExamStore()
  const net = netHash(req)
  let attempt

  if ('token' in parsed.data) {
    const pass = readPass(parsed.data.token)
    if (!pass || pass.slug !== exam.slug) return fail('bad_pass', 'ادخل باسمك ورقمك تاني.', 401)
    attempt = await store.getAttempt(pass.aid)
    if (!attempt) return fail('bad_pass', 'ادخل باسمك ورقمك تاني.', 401)
    await store.addEvent(attempt.id, 'resume', net, { via: 'pass' })
  } else {
    const { name, type, consent } = parsed.data
    const nameProblem = nameError(name)
    if (nameProblem === 'empty') return fail('name', 'اكتب اسمك.')
    if (nameProblem === 'not_arabic') return fail('name', 'اكتب اسمك بالحروف العربي.')
    if (nameProblem === 'not_triple') return fail('name', 'اكتب اسمك الثلاثي: اسمك واسم والدك واسم جدك.')
    const phone = normalizePhone(parsed.data.phone)
    if (!EG_MOBILE.test(phone)) return fail('phone', 'رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.')

    const existing = await store.findAttempt(exam.slug, phone)
    if (existing) {
      if (!same(existing.full_name, name)) {
        return fail('name_mismatch', 'الرقم ده دخل الامتحان باسم تاني. اكتب الاسم بالظبط زي ما كتبته أول مرة.', 409)
      }
      attempt = existing
      await store.addEvent(attempt.id, 'resume', net, { via: 'form' })
    } else {
      if (phase === 'closed') return fail('closed', 'الامتحان ده اتقفل مع آخر الترم.', 403)
      // The order rule: the exam before this one has to be over for this number.
      const prev = previousExam(exam)
      if (prev) {
        const before = await store.findAttempt(prev.slug, phone)
        if (!before || !attemptOver(before, now)) {
          return fail(
            'order',
            `لازم تخلّص «${prev.title}» الأول، وبعدين الامتحان ده يفتح لك.`,
            403,
          )
        }
        if (!same(before.full_name, name)) {
          return fail('name_mismatch', 'الرقم ده دخل الامتحانات اللي فاتت باسم تاني. اكتب نفس الاسم.', 409)
        }
      }
      // No clock starts on an exam whose paper is not uploaded yet.
      if (!(await store.getPaper(exam.slug))) return fail('no_paper', 'الامتحان مش جاهز. كلّم المستر.', 503)
      const ends = Math.min(now + WEEKLY.minutes * 60_000, Date.parse(WEEKLY.closesAt))
      attempt = await store.createAttempt({
        exam_slug: exam.slug,
        phone,
        full_name: normalizeName(name),
        student_type: type,
        contact_consent: type === 'exam_only' ? Boolean(consent) : true,
        ends_at: new Date(ends).toISOString(),
        order_seed: newSeed(),
        net_hash: net,
        device_summary: deviceSummary(req),
      })
      await store.addEvent(attempt.id, 'start', net)
    }
  }

  const token = issuePass(
    { aid: attempt.id, phone: attempt.phone, slug: exam.slug },
    Date.parse(attempt.ends_at) + 3_600_000 - now,
  )
  const student = { id: attempt.id, name: attempt.full_name, phone: attempt.phone }

  // Over: close it if the page was left open, mark it, and show the result.
  if (attemptOver(attempt, now)) {
    const done = await finishAttempt(attempt, net)
    return NextResponse.json({
      ok: true,
      done: true,
      token,
      attempt: { ...student, receipt: done.attempt.receipt_code },
      result: done.result ? publicResult(done.result) : null,
    })
  }

  const paper = await store.getPaper(exam.slug)
  if (!paper) return fail('no_paper', 'الامتحان مش جاهز. كلّم المستر.', 503)

  await store.updateAttempt(attempt.id, { last_seen_at: new Date(now).toISOString() })
  const answers = await store.getAnswers(attempt.id)

  return NextResponse.json({
    ok: true,
    done: false,
    token,
    attempt: { ...student, endsAt: Date.parse(attempt.ends_at) },
    serverNow: Date.now(),
    paper: personalize(paper, attempt.order_seed),
    answers: answers.map((a) => ({ id: a.question_id, value: a.value, rev: a.rev, flagged: a.flagged })),
  })
}
