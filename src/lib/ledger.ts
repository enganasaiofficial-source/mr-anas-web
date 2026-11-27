/**
 * كشف الحساب — one line per money movement, and the totals the page shows on
 * top. Pure so scripts/verify-finance.mjs can check the arithmetic.
 *
 * An "in" line is money that comes to the owner; "out" is money he pays. Each
 * line is due (not settled yet), done (arrived or paid) or deferred (settled
 * later by agreement). Deferred money is kept out of "due" so the number the
 * owner chases this month is only what should already have arrived.
 */

export const DIRECTIONS = ['in', 'out'] as const
export const STATUSES = ['due', 'done', 'deferred'] as const

export type Direction = (typeof DIRECTIONS)[number]
export type Status = (typeof STATUSES)[number]

export type LedgerEntry = {
  id: string
  date: string
  party: string
  direction: Direction
  amount: number
  status: Status
  period: string | null
  note: string | null
}

export const DIRECTION_LABELS: Record<Direction, string> = { in: 'داخل', out: 'طالع' }

export const STATUS_LABELS: Record<Direction, Record<Status, string>> = {
  in: { due: 'مستحق لينا', done: 'وصل', deferred: 'مؤجل' },
  out: { due: 'علينا', done: 'اتدفع', deferred: 'مؤجل' },
}

/** Suggestions for the party box; any other name can be typed. */
export const PARTIES = ['Code Up', 'السنتر', 'مونتاج', 'استوديو', 'مصاريف']

export type LedgerSummary = {
  received: number
  dueIn: number
  deferredIn: number
  paid: number
  dueOut: number
  /** What actually came in minus what actually went out. */
  net: number
}

const cents = (n: number) => Math.round(n * 100) / 100

export function summarizeLedger(entries: LedgerEntry[]): LedgerSummary {
  const total = (direction: Direction, status: Status) =>
    cents(
      entries
        .filter((e) => e.direction === direction && e.status === status)
        .reduce((sum, e) => sum + e.amount, 0),
    )
  const received = total('in', 'done')
  const paid = total('out', 'done')
  return {
    received,
    dueIn: total('in', 'due'),
    deferredIn: total('in', 'deferred'),
    paid,
    dueOut: total('out', 'due'),
    net: cents(received - paid),
  }
}
