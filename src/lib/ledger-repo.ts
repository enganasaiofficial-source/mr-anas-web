import 'server-only'

import { z } from 'zod'
import { getSupabaseAdmin } from '@/lib/supabase'
import type { SessionUser } from '@/lib/auth'
import { DIRECTIONS, STATUSES, type LedgerEntry } from '@/lib/ledger'

/**
 * Reads and writes كشف الحساب (finance_ledger, migration 015).
 *
 * Same rule as finance-repo: a row that does not parse is skipped rather than
 * breaking the page, and a missing table is reported instead of hidden.
 */

export const entrySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  party: z.string().trim().min(1).max(60),
  direction: z.enum(DIRECTIONS),
  amount: z.coerce.number().finite().min(0).max(10_000_000),
  status: z.enum(STATUSES),
  period: z.string().trim().max(60).nullable(),
  note: z.string().trim().max(1000).nullable(),
})

export type EntryInput = z.infer<typeof entrySchema>

const rowSchema = entrySchema.extend({ id: z.string().uuid() })

export async function getLedger(): Promise<{ entries: LedgerEntry[]; problem: string | null }> {
  const { data, error } = await getSupabaseAdmin()
    .from('finance_ledger')
    .select('id, entry_date, party, direction, amount, status, period, note')
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error)
    return {
      entries: [],
      problem: `تعذّر قراءة كشف الحساب (${error.message}). غالبًا الميجريشن 015 لسه ماتشغّلش.`,
    }

  const entries = (data ?? []).flatMap((row) => {
    const parsed = rowSchema.safeParse({ ...row, date: row.entry_date })
    return parsed.success ? [parsed.data] : []
  })
  return { entries, problem: null }
}

const toRow = (actor: SessionUser, entry: EntryInput) => ({
  entry_date: entry.date,
  party: entry.party,
  direction: entry.direction,
  amount: entry.amount,
  status: entry.status,
  period: entry.period,
  note: entry.note,
  updated_at: new Date().toISOString(),
  updated_by: actor.id,
})

export async function addEntry(actor: SessionUser, entry: EntryInput): Promise<void> {
  const { error } = await getSupabaseAdmin().from('finance_ledger').insert(toRow(actor, entry))
  if (error) throw new Error(error.message)
}

export async function updateEntry(actor: SessionUser, id: string, entry: EntryInput): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from('finance_ledger')
    .update(toRow(actor, entry))
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function deleteEntry(id: string): Promise<void> {
  const { error } = await getSupabaseAdmin().from('finance_ledger').delete().eq('id', id)
  if (error) throw new Error(error.message)
}
