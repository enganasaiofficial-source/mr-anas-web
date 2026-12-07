import { redirect } from 'next/navigation'
import { guardPage } from '@/lib/auth'
import { getUnitExamStore, type Attempt } from '@/lib/unit-exam-store'
import { getWeeklyExamStore, type WeeklyResult, type Redemption } from '@/lib/weekly-exam-store'
import { discountBalance } from '@/lib/weekly-exam-grade'
import { normalizePhone, EG_MOBILE } from '@/lib/phone'
import { WEEKLY, WEEKLY_EXAMS } from '@/content/weekly-exams'
import { Panel, Shell, Stat } from '@/components/dashboard/Shell'
import { RedeemButton } from '@/components/dashboard/RedeemButton'
import { toArabicDigits } from '@/lib/arabic'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'امتحان الجمعة الشامل' }

/**
 * The weekly exams for the team.
 *
 *  - Everyone: look a student up by the number they give you, see their marks
 *    and discount balance, and mark the discount spent («اتصرف»).
 *  - Admin: every student in one table, with numbers (phones are admin-only,
 *    like every other screen here), and how many took each exam.
 */
const ar = (n: number | string) => toArabicDigits(n)
const fmt = (v: number | null) => (v === null ? '—' : ar(v))

type Student = {
  phone: string
  name: string
  type: Attempt['student_type']
  byExam: Record<string, { attempt: Attempt; result: WeeklyResult | null }>
  balance: { percent: number; exams: string[] }
  spent: number
}

export default async function WeeklyExamDashboard({ searchParams }: { searchParams: Promise<{ phone?: string }> }) {
  const guard = await guardPage()
  if ('redirect' in guard) redirect(guard.redirect)
  const { user } = guard
  const isAdmin = user.role === 'admin'
  const q = (await searchParams).phone ?? ''

  let failure: string | null = null
  let attempts: Attempt[] = []
  let results: WeeklyResult[] = []
  let redemptions: Redemption[] = []
  try {
    const store = getUnitExamStore()
    const weekly = getWeeklyExamStore()
    ;[attempts, results, redemptions] = await Promise.all([
      Promise.all(WEEKLY_EXAMS.map((e) => store.listAttempts(e.slug))).then((x) => x.flat()),
      weekly.listResults(),
      weekly.listRedemptions(),
    ])
  } catch (e) {
    failure = e instanceof Error ? e.message : String(e)
  }

  const resultOf = new Map(results.map((r) => [r.attempt_id, r]))
  const students = new Map<string, Student>()
  for (const a of attempts) {
    const s = students.get(a.phone) ?? { phone: a.phone, name: a.full_name, type: a.student_type, byExam: {}, balance: { percent: 0, exams: [] }, spent: 0 }
    s.byExam[a.exam_slug] = { attempt: a, result: resultOf.get(a.id) ?? null }
    students.set(a.phone, s)
  }
  for (const s of students.values()) {
    const mine = redemptions.filter((r) => r.phone === s.phone)
    const qualifying = Object.values(s.byExam).filter((x) => x.result?.qualifies).map((x) => x.attempt.exam_slug)
    s.balance = discountBalance(qualifying, mine.flatMap((r) => r.exam_slugs), WEEKLY.discountPerExam, WEEKLY.discountCap)
    s.spent = mine.reduce((t, r) => t + r.percent, 0)
  }

  const phone = q ? normalizePhone(q) : ''
  const found = phone && EG_MOBILE.test(phone) ? students.get(phone) ?? null : null

  return (
    <Shell user={user}>
      <div className="mb-6">
        <h1 className="text-xl font-extrabold text-ink">امتحان الجمعة الشامل</h1>
        <p className="mt-1 text-xs text-ink-faint">الدرجات ورصيد الخصم: ٥٪ لكل امتحان فيه ٩٠٪ أو أكتر، والحد الأقصى ٥٠٪</p>
      </div>

      {failure && (
        <p className="mb-6 rounded border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-200">
          مش قادرين نقرا البيانات: {failure}. اتأكد إن migration 015 اتشغّل في Supabase.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {WEEKLY_EXAMS.map((e) => (
          <Stat key={e.slug} label={`الأسبوع ${ar(e.n)}: دخلوا`} value={ar(attempts.filter((a) => a.exam_slug === e.slug).length)} />
        ))}
        <Stat label="ليهم رصيد خصم" value={ar([...students.values()].filter((s) => s.balance.percent > 0).length)} accent />
      </div>

      {/* ── Look one student up ─────────────────────────────────────────── */}
      <Panel title="رصيد طالب" note="اكتب الرقم اللي الطالب بيقوله" className="mt-6">
        <form method="get" className="flex flex-wrap gap-2">
          <input name="phone" dir="ltr" defaultValue={q} placeholder="01xxxxxxxxx" inputMode="tel"
            className="w-48 rounded border border-navy-line bg-navy-deep px-3 py-2 text-sm text-ink" />
          <button type="submit" className="rounded bg-gold px-4 py-2 text-sm font-extrabold text-navy-deep">اعرض</button>
        </form>
        {q && !found && <p className="mt-4 text-sm text-ink-muted">الرقم ده ما دخلش أي امتحان جمعة.</p>}
        {found && (
          <div className="mt-5 space-y-3">
            <p className="font-extrabold text-ink">{found.name}</p>
            <ExamMarks s={found} />
            <div className="flex flex-wrap items-center gap-3 rounded border border-gold/40 bg-gold/[0.07] p-4">
              <p className="text-sm text-ink">الرصيد دلوقتي: <b className="text-lg text-gold">{ar(found.balance.percent)}٪</b></p>
              {found.spent > 0 && <p className="text-xs text-ink-muted">(اتصرف قبل كده {ar(found.spent)}٪)</p>}
              {found.balance.percent > 0 && <RedeemButton phone={found.phone} percent={found.balance.percent} />}
            </div>
          </div>
        )}
      </Panel>

      {/* ── Everyone (admin) ───────────────────────────────────────────── */}
      {isAdmin && (
        <Panel title="كل الطلاب" className="mt-6">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-sm">
              <thead>
                <tr className="border-b border-navy-line text-xs text-ink-faint">
                  <th className="p-2 text-start">الطالب</th>
                  <th className="p-2 text-start">الرقم</th>
                  <th className="p-2 text-start">النوع</th>
                  {WEEKLY_EXAMS.map((e) => (
                    <th key={e.slug} className="p-2 text-start">أسبوع {ar(e.n)}</th>
                  ))}
                  <th className="p-2 text-start">الرصيد</th>
                  <th className="p-2" />
                </tr>
              </thead>
              <tbody>
                {[...students.values()].map((s) => (
                  <tr key={s.phone} className="border-b border-navy-line/60 align-top">
                    <td className="p-2 font-bold text-ink">{s.name}</td>
                    <td className="p-2 font-mono text-ink-muted" dir="ltr">{s.phone}</td>
                    <td className="p-2 text-ink-muted">{s.type === 'online' ? 'أونلاين' : s.type === 'center' ? 'سنتر' : 'امتحان بس'}</td>
                    {WEEKLY_EXAMS.map((e) => (
                      <td key={e.slug} className="p-2 text-ink">{cell(s.byExam[e.slug])}</td>
                    ))}
                    <td className="p-2 font-extrabold text-gold">{ar(s.balance.percent)}٪</td>
                    <td className="p-2">{s.balance.percent > 0 && <RedeemButton phone={s.phone} percent={s.balance.percent} />}</td>
                  </tr>
                ))}
                {!students.size && (
                  <tr>
                    <td colSpan={5 + WEEKLY_EXAMS.length} className="p-6 text-center text-ink-faint">لسه محدش دخل.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </Shell>
  )
}

function cell(x: { attempt: Attempt; result: WeeklyResult | null } | undefined): string {
  if (!x) return '—'
  if (!x.result) return x.attempt.submitted_at ? 'سلّم' : 'شغال'
  const r = x.result
  if (r.total !== null) return `${fmt(r.total)}/${ar(r.max_score)}${r.qualifies ? ' ★' : ''}`
  return `${fmt(r.auto_score)}/${ar(r.auto_max)} + مقالي`
}

function ExamMarks({ s }: { s: Student }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {WEEKLY_EXAMS.map((e) => (
        <li key={e.slug} className="flex justify-between gap-3 rounded bg-navy-soft/60 px-3 py-2">
          <span className="text-ink">{e.title}</span>
          <span className="font-bold text-ink">{cell(s.byExam[e.slug])}</span>
        </li>
      ))}
    </ul>
  )
}
