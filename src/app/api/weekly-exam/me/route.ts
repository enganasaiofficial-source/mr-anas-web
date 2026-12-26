import { NextResponse } from 'next/server'
import { z } from 'zod'
import { VERSION_NAMES, WEEKLY, WEEKLY_EXAMS, weeklyPhase, type WeeklyVersion } from '@/content/weekly-exams'
import { normalizePhone, EG_MOBILE } from '@/lib/phone'
import { normalizeName } from '@/lib/name'
import { normalizeArabic } from '@/lib/arabic'
import { getUnitExamStore } from '@/lib/unit-exam-store'
import { netHash } from '@/lib/unit-exam-server'
import { resultKey, resultToken } from '@/lib/results'
import { WEEKLY_REPORTS } from '@/content/results-weekly'
import { attemptOver, balanceFor, finishAttempt, publicResult, type PublicResult } from '@/lib/weekly-exam-server'
import { papersOf, roleOf, WEEKLY_PAPERS, type Role } from '@/lib/weekly-exam-versions'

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

type VersionRow = {
  slug: string
  version: WeeklyVersion
  role: Role
  /** `training` = open as training; `training_locked` = opens once the exam is handed in. */
  state: 'before' | 'locked' | 'available' | 'training' | 'training_locked' | 'in_progress' | 'done' | 'closed'
  receipt: string | null
  result: PublicResult | null
  /** The student's encrypted PDF report, once the essays are marked and it is published. */
  report: { token: string; key: string; name: string } | null
}
type Week = { n: number; title: string; scope: string; opensAt: string; versions: VersionRow[] }

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ ok: false, message: 'اكتب اسمك ورقمك.' }, { status: 400 })
  const phone = normalizePhone(parsed.data.phone)
  if (!EG_MOBILE.test(phone)) {
    return NextResponse.json({ ok: false, message: 'رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.' }, { status: 400 })
  }

  const store = getUnitExamStore()
  const now = Date.now()
  const attempts = (await Promise.all(WEEKLY_PAPERS.map((p) => store.findAttempt(p.slug, phone))))
  const fold = (s: string) => normalizeArabic(normalizeName(s)).replace(/\s+/g, '')
  const taken = attempts.filter((a) => a !== null)
  if (taken.length && !taken.some((a) => fold(a!.full_name) === fold(parsed.data.name))) {
    return NextResponse.json({ ok: false, message: 'الاسم مش مطابق للاسم اللي امتحنت بيه بالرقم ده. اكتبه بالظبط زي أول مرة.' }, { status: 409 })
  }

  const net = netHash(req)
  const weeks: Week[] = []
  const results = []
  let prevOver = true
  for (const exam of WEEKLY_EXAMS) {
    const phase = weeklyPhase(exam, now)
    const papers = papersOf(exam)
    const week = taken.filter((a) => papers.some((p) => p.slug === a.exam_slug))
    const versions: VersionRow[] = []
    for (const { slug, version } of papers) {
      const a = week.find((x) => x.exam_slug === slug)
      const base = { slug, version, role: week.length && !a ? 'training' as const : roleOf(slug, week), receipt: null, result: null, report: null }
      if (!a) {
        const state: VersionRow['state'] =
          phase !== 'open' ? phase
          : week.length ? (week.every((x) => attemptOver(x, now)) ? 'training' : 'training_locked')
          : version === 'easy' || prevOver ? 'available' : 'locked'
        versions.push({ ...base, state })
        continue
      }
      if (!attemptOver(a, now)) {
        versions.push({ ...base, state: 'in_progress' })
        continue
      }
      const done = await finishAttempt(a, net)
      if (done.result) results.push(done.result)
      const reportToken = resultToken(a.id, slug)
      const label = papers.length > 1 ? ` - ${VERSION_NAMES[version]}` : ''
      const report = done.result?.finalized_at && WEEKLY_REPORTS[slug]?.has(reportToken)
        ? { token: reportToken, key: resultKey(a.id, slug), name: `تقرير امتحان الجمعة ${exam.n}${label} - ${a.full_name}.pdf` }
        : null
      versions.push({ ...base, state: 'done', receipt: done.attempt.receipt_code, result: done.result ? publicResult(done.result, week) : null, report })
    }
    weeks.push({ n: exam.n, title: exam.title, scope: exam.scope, opensAt: exam.opensAt, versions })
    prevOver = week.some((a) => attemptOver(a, now))
  }

  const balance = await balanceFor(phone, results)
  return NextResponse.json({
    ok: true,
    name: taken[0]?.full_name ?? null,
    weeks,
    discount: { percent: balance.percent, exams: balance.exams.length, cap: WEEKLY.discountCap, perExam: WEEKLY.discountPerExam },
  }, { headers: { 'Cache-Control': 'no-store' } })
}
