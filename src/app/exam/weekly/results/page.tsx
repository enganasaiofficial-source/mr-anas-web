import type { Metadata } from 'next'
import Link from 'next/link'
import { Container } from '@/components/ui/Container'
import { toArabicDigits } from '@/lib/arabic'
import { getUnitExamStore } from '@/lib/unit-exam-store'
import { getWeeklyExamStore } from '@/lib/weekly-exam-store'
import { WEEKLY, WEEKLY_EXAMS } from '@/content/weekly-exams'

/**
 * Results list of the weekly exams (owner, 2026-12-18): one list per exam whose
 * essays are marked, newest first.
 *
 * Names come from Supabase on each request and never enter this public repo.
 * Only the first two names and the total leave the server: no phone, no id.
 * A place number is printed for places 1 to 10 only (owner's unit-exam rule).
 */
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'نتايج امتحان الجمعة الشامل',
  description: 'نتايج امتحان الجمعة الشامل، تانية بكالوريا.',
  alternates: { canonical: '/exam/weekly/results' },
  robots: { index: false, follow: false },
}

const TOP = 10
const ar = (n: number | string) => toArabicDigits(n)

/** «عبد الرحمن علي فتحي» → «عبد الرحمن علي». */
function shortName(full: string): string {
  const w = full.trim().split(/\s+/)
  return w.slice(0, w[0] === 'عبد' ? 3 : 2).join(' ')
}

type Row = { name: string; total: number; max: number; place: number; qualifies: boolean }

async function loadLists() {
  const [results, attempts] = await Promise.all([
    getWeeklyExamStore().listResults(),
    Promise.all(WEEKLY_EXAMS.map((e) => getUnitExamStore().listAttempts(e.slug))).then((x) => x.flat()),
  ])
  const nameOf = new Map(attempts.map((a) => [a.id, a.full_name]))
  return WEEKLY_EXAMS.map((exam) => {
    const marked = results
      .filter((r) => r.exam_slug === exam.slug && r.finalized_at && r.total !== null && nameOf.has(r.attempt_id))
      .sort((a, b) => b.total! - a.total!)
    const rows: Row[] = marked.map((r) => ({
      name: shortName(nameOf.get(r.attempt_id)!),
      total: r.total!,
      max: r.max_score,
      // A tie shares the place, and the next score takes the next number.
      place: new Set(marked.filter((x) => x.total! > r.total!).map((x) => x.total)).size + 1,
      qualifies: r.qualifies,
    }))
    return { exam, rows }
  })
    .filter((l) => l.rows.length > 0)
    .reverse()
}

export default async function WeeklyResultsPage() {
  let lists: Awaited<ReturnType<typeof loadLists>> | null = null
  try {
    lists = await loadLists()
  } catch (e) {
    console.error('weekly results list', e)
  }

  return (
    <div className="bg-navy-deep py-10 sm:py-14">
      <Container width="content">
        <div className="mx-auto max-w-2xl">
          <div className="card p-5 sm:p-8">
            <span aria-hidden="true" className="trace-rule mb-5" />
            <p className="text-sm font-bold text-gold">{WEEKLY.grade}</p>
            <h1 className="mt-2 text-title font-extrabold text-ink">نتايج امتحان الجمعة الشامل</h1>
            <p className="mt-2 text-body text-ink-muted">
              الدرجة من {ar(WEEKLY.marks)}، شاملة المقالي. علامة ⭐ معناها ٩٠٪ أو أكتر: خصم ٥٪ اتضاف للرصيد.
            </p>

            {lists === null && (
              <p role="alert" className="mt-7 text-body font-bold text-ink">مش قادرين نجيب النتايج دلوقتي. جرّب تاني بعد شوية.</p>
            )}
            {lists?.length === 0 && <p className="mt-7 text-body text-ink-muted">لسه مفيش نتايج نزلت.</p>}

            {lists?.map(({ exam, rows }) => (
              <section key={exam.slug} aria-labelledby={exam.slug} className="mt-8">
                <h2 id={exam.slug} className="font-extrabold text-ink">{exam.title}</h2>
                <p className="mt-1 text-sm text-ink-muted">{exam.scope}</p>
                <ol className="mt-4 space-y-2">
                  {rows.map((r, i) => (
                    <li key={i} className={`flex items-center gap-3 rounded border px-4 py-3 ${r.qualifies ? 'border-gold bg-gold/10' : 'border-navy-line'}`}>
                      <span className="w-7 shrink-0 text-center font-extrabold text-gold">{r.place <= TOP ? ar(r.place) : ''}</span>
                      <span className="min-w-0 flex-1 font-bold text-ink">
                        {r.name}
                        {r.qualifies && <span className="ms-2 whitespace-nowrap text-sm text-gold">⭐ خصم ٥٪</span>}
                      </span>
                      <span className="shrink-0 font-extrabold text-ink">{ar(r.total)} / {ar(r.max)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ))}

            <Link href="/exam/weekly" className="mt-8 block rounded bg-gold py-3 text-center font-extrabold text-navy-deep">
              تفاصيل درجتك والدروس اللي تراجعها
            </Link>
          </div>
        </div>
      </Container>
    </div>
  )
}
