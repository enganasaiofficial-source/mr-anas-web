import Link from 'next/link'
import { redirect } from 'next/navigation'
import { guardPage } from '@/lib/auth'
import { getLedger } from '@/lib/ledger-repo'
import { DIRECTION_LABELS, STATUS_LABELS, summarizeLedger, type LedgerEntry } from '@/lib/ledger'
import { Panel, Shell, Stat } from '@/components/dashboard/Shell'
import { DeleteEntry, EntryForm } from '@/components/dashboard/LedgerForms'
import { toArabicDigits } from '@/lib/arabic'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'كشف الحساب' }

/**
 * كشف الحساب: every amount that came in, went out, or is still owed, one line
 * each. Admin only, for the same reason as the finance planner (BIZ-12).
 */

const money = (n: number) => {
  const fixed = Number.isInteger(n) ? String(n) : n.toFixed(2)
  const [whole, part] = fixed.split('.')
  const grouped = Number(whole).toLocaleString('en-US').replace(/,/g, '٬')
  return toArabicDigits(part ? `${grouped}٫${part}` : grouped)
}

const day = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return toArabicDigits(`${Number(d)}/${Number(m)}/${y}`)
}

const statusTone: Record<LedgerEntry['status'], string> = {
  done: 'border-emerald-400/40 text-emerald-300',
  due: 'border-gold/50 text-gold',
  deferred: 'border-navy-line text-ink-faint',
}

export default async function LedgerPage() {
  const guard = await guardPage()
  if ('redirect' in guard) redirect(guard.redirect)
  const { user } = guard
  if (user.role !== 'admin') redirect('/dashboard')

  const { entries, problem } = await getLedger()
  const summary = summarizeLedger(entries)
  const today = new Date().toISOString().slice(0, 10)

  return (
    <Shell user={user}>
      <nav className="mb-5 flex flex-wrap gap-4">
        <Link
          href="/dashboard/finance"
          className="text-xs font-bold text-gold transition-colors duration-200 hover:text-ink"
        >
          ← رجوع للحسابات
        </Link>
      </nav>

      {problem && (
        <p
          role="alert"
          className="mb-5 rounded border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200"
        >
          {problem}
        </p>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="مستحق لينا"
          value={money(summary.dueIn)}
          accent
          hint={<span className="text-xs text-ink-faint">لسه ما وصلش</span>}
        />
        <Stat
          label="وصل"
          value={money(summary.received)}
          hint={<span className="text-xs text-ink-faint">كل اللي دخل فعلًا</span>}
        />
        <Stat
          label="مؤجل"
          value={money(summary.deferredIn)}
          hint={<span className="text-xs text-ink-faint">متفق يتقفل بعدين</span>}
        />
        <Stat
          label="الصافي"
          value={money(summary.net)}
          hint={
            <span className="text-xs text-ink-faint">
              اللي وصل ناقص اللي اتدفع ({money(summary.paid)})
              {summary.dueOut > 0 && ` · علينا ${money(summary.dueOut)}`}
            </span>
          }
        />
      </section>

      <Panel title="ضيف حركة" note="أي فلوس داخلة أو طالعة أو مستحقة" className="mt-6">
        <EntryForm today={today} />
      </Panel>

      <Panel
        title="الحركات"
        note={`${toArabicDigits(entries.length)} حركة، الأحدث فوق. دوس على الحركة عشان تعدّلها`}
        className="mt-6"
      >
        {entries.length === 0 ? (
          <p className="text-sm text-ink-faint">لسه مفيش حركات.</p>
        ) : (
          <div className="grid gap-2">
            {entries.map((e) => (
              <details key={e.id} className="rounded border border-navy-line bg-navy-soft/20">
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 p-3 text-sm">
                  <span className="w-24 font-mono text-ink-faint">{day(e.date)}</span>
                  <span className="min-w-[6rem] font-bold text-ink">{e.party}</span>
                  <span className="text-xs text-ink-muted">{DIRECTION_LABELS[e.direction]}</span>
                  <span
                    className={`font-mono font-extrabold ${e.direction === 'in' ? 'text-emerald-300' : 'text-red-300'}`}
                  >
                    {e.direction === 'out' ? '−' : ''}
                    {money(e.amount)}
                  </span>
                  <span className={`rounded border px-2 py-0.5 text-xs font-bold ${statusTone[e.status]}`}>
                    {STATUS_LABELS[e.direction][e.status]}
                  </span>
                  {e.period && <span className="text-xs text-ink-faint">الفترة {e.period}</span>}
                  {e.note && <span className="w-full text-xs text-ink-muted">{e.note}</span>}
                </summary>
                <div className="grid gap-4 border-t border-navy-line p-4">
                  <EntryForm entry={e} today={today} />
                  <DeleteEntry id={e.id} />
                </div>
              </details>
            ))}
          </div>
        )}
      </Panel>
    </Shell>
  )
}
