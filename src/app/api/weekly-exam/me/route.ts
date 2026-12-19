import { NextResponse } from 'next/server'
import { z } from 'zod'
import { WEEKLY, WEEKLY_EXAMS, weeklyPhase } from '@/content/weekly-exams'
import { normalizePhone, EG_MOBILE } from '@/lib/phone'
import { normalizeName } from '@/lib/name'
import { normalizeArabic } from '@/lib/arabic'
import { getUnitExamStore } from '@/lib/unit-exam-store'
import { netHash } from '@/lib/unit-exam-server'
import { resultKey, resultToken } from '@/lib/results'
import { WEEKLY_REPORTS } from '@/content/results-weekly'
import { attemptOver, balanceFor, finishAttempt, publicResult, type PublicResult } from '@/lib/weekly-exam-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * «رصيدي»: every weekly exam of one student — its state, its mark — and the
 * discount balance.
 *
 * The number alone is not enough (anyone can know a classmate's number): the
 * triple name has to match the one the exams were taken with, the same check
 * as resuming an exam on another device.
 */
const Body = z.object({ name: z.string().max(120), phone: z.string().max(30) })

type Row = {
  slug: string
  n: number
  title: string
  scope: string
  opensAt: string
  state: 'before' | 'locked' | 'available' | 'in_progress' | 'done' | 'closed'
  receipt: string | null
  result: PublicResult | null
  /** The student's encrypted PDF report, once the essays are marked and it is published. */
  report: { token: string; key: string; name: string } | null
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ ok: false, message: 'اكتب اسمك ورقمك.' }, { status: 400 })
  const phone = normalizePhone(parsed.data.phone)
  if (!EG_MOBILE.test(phone)) {
    return NextResponse.json({ ok: false, message: 'رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.' }, { status: 400 })
  }

  const store = getUnitExamStore()
  const now = Date.now()
  const attempts = (await Promise.all(WEEKLY_EXAMS.map((e) => store.findAttempt(e.slug, phone))))
  const fold = (s: string) => normalizeArabic(normalizeName(s)).replace(/\s+/g, '')
  const taken = attempts.filter((a) => a !== null)
  if (taken.length && !taken.some((a) => fold(a!.full_name) === fold(parsed.data.name))) {
    return NextResponse.json({ ok: false, message: 'الاسم مش مطابق للاسم اللي امتحنت بيه بالرقم ده. اكتبه بالظبط زي أول مرة.' }, { status: 409 })
  }

  const net = netHash(req)
  const rows: Row[] = []
  const results = []
  let prevOver = true
  for (const [i, exam] of WEEKLY_EXAMS.entries()) {
    const a = attempts[i]
    const phase = weeklyPhase(exam, now)
    const base = { slug: exam.slug, n: exam.n, title: exam.title, scope: exam.scope, opensAt: exam.opensAt, receipt: null, result: null, report: null }
    if (!a) {
      const state: Row['state'] = phase === 'before' ? 'before' : phase === 'closed' ? 'closed' : prevOver ? 'available' : 'locked'
      rows.push({ ...base, state })
      prevOver = false
      continue
    }
    if (!attemptOver(a, now)) {
      rows.push({ ...base, state: 'in_progress' })
      prevOver = false
      continue
    }
    const done = await finishAttempt(a, net)
    if (done.result) results.push(done.result)
    const reportToken = resultToken(a.id, exam.slug)
    const report = done.result?.finalized_at && WEEKLY_REPORTS[exam.slug]?.has(reportToken)
      ? { token: reportToken, key: resultKey(a.id, exam.slug), name: `تقرير امتحان الجمعة ${exam.n} - ${a.full_name}.pdf` }
      : null
    rows.push({ ...base, state: 'done', receipt: done.attempt.receipt_code, result: done.result ? publicResult(done.result) : null, report })
    prevOver = true
  }

  const balance = await balanceFor(phone, results)
  return NextResponse.json({
    ok: true,
    name: taken[0]?.full_name ?? null,
    exams: rows,
    discount: { percent: balance.percent, exams: balance.exams.length, cap: WEEKLY.discountCap, perExam: WEEKLY.discountPerExam },
  }, { headers: { 'Cache-Control': 'no-store' } })
}
