import type { Metadata } from 'next'
import { Container } from '@/components/ui/Container'
import { Icon } from '@/components/ui/Icon'
import { WeeklyHub } from '@/components/weekly-exam/WeeklyHub'
import { toArabicDigits } from '@/lib/arabic'
import { UNIT_EXAM_AI_WARNING } from '@/content/unit-exam'
import { WEEKLY, WEEKLY_RULES } from '@/content/weekly-exams'

/**
 * امتحان الجمعة الشامل — every weekly exam, the student's marks and discount.
 *
 * Rendered on every request; which exam is open is decided on the server
 * (api/weekly-exam/*), never by the student's clock. Like every exam page on
 * this site, it renders NO questions: the paper only ever comes from
 * /api/weekly-exam/start, without answers.
 */
export const dynamic = 'force-dynamic'

const ar = (n: number | string) => toArabicDigits(n)

export const metadata: Metadata = {
  title: 'امتحان الجمعة الشامل',
  description: `كل جمعة امتحان شامل بنسختين: سهلة وصعبة. ساعة ونص، ${ar(WEEKLY.questions)} سؤال، ${ar(WEEKLY.marks)} درجة.`,
  alternates: { canonical: '/exam/weekly' },
}

export default function WeeklyExamPage() {
  return (
    <div className="surface-light bg-paper-soft py-10 text-ink sm:py-14">
      <Container width="content">
        <div className="mx-auto max-w-2xl">
          <div className="card p-6 sm:p-8">
            <span aria-hidden="true" className="trace-rule mb-5" />
            <p className="text-sm font-bold text-gold">{WEEKLY.grade}</p>
            <h1 className="mt-2 text-title font-extrabold text-ink">امتحان الجمعة الشامل</h1>
            <p className="mt-2 text-body text-ink-muted">
              كل جمعة الساعة ٨ بالليل بينزل امتحان على كل اللي اتشرح لحد دلوقتي، بنسختين: سهلة وصعبة. اختار اللي تناسبك.
            </p>

            <dl className="mt-6 grid grid-cols-3 gap-3 border-y border-navy-line py-4 text-center">
              <Fact label="الزمن" value="ساعة ونص" />
              <Fact label="الأسئلة" value={ar(WEEKLY.questions)} />
              <Fact label="الدرجة" value={ar(WEEKLY.marks)} />
            </dl>

            <section className="mt-7" aria-label="امتحاناتي">
              <WeeklyHub />
            </section>

            <section className="mt-8" aria-labelledby="weekly-rules">
              <h2 id="weekly-rules" className="mb-3 font-extrabold text-ink">القواعد</h2>
              <ul className="space-y-2.5">
                {WEEKLY_RULES.map((rule) => (
                  <li key={rule} className="flex items-start gap-2.5 text-body leading-relaxed text-ink-muted">
                    <span className="mt-1 shrink-0 text-gold">
                      <Icon name="check" className="h-4 w-4" />
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </section>

            <div className="mt-6 rounded border border-gold/40 bg-gold/[0.07] p-5">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 shrink-0 text-gold">
                  <Icon name="shield" className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-extrabold text-ink">تنبيه بخصوص الذكاء الاصطناعي</p>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{UNIT_EXAM_AI_WARNING}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-bold text-ink-muted">{label}</dt>
      <dd className="mt-1 text-lg font-extrabold text-ink">{value}</dd>
    </div>
  )
}
