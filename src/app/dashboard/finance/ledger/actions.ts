'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { audit, requireAdmin } from '@/lib/auth'
import { addEntry, deleteEntry, entrySchema, updateEntry } from '@/lib/ledger-repo'
import type { ActionState } from '@/app/dashboard/actions'

/**
 * كشف الحساب's writes. The permission check is the first statement, before
 * the form is read, like every dashboard action.
 */

const text = (value: FormDataEntryValue | null) => String(value ?? '').trim() || null
const uuid = z.string().uuid()

export async function saveEntryAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  let actor
  try {
    actor = await requireAdmin()
  } catch {
    return { error: 'الصفحة دي للأدمن بس.' }
  }

  const parsed = entrySchema.safeParse({
    date: String(form.get('date') ?? ''),
    party: String(form.get('party') ?? ''),
    direction: String(form.get('direction') ?? ''),
    amount: String(form.get('amount') ?? '').trim() || 'x',
    status: String(form.get('status') ?? ''),
    period: text(form.get('period')),
    note: text(form.get('note')),
  })
  if (!parsed.success)
    return { error: `فيه خانة ناقصة أو مش مظبوطة (${parsed.error.issues[0]?.path.join(' ← ')}).` }

  const id = text(form.get('id'))
  if (id !== null && !uuid.safeParse(id).success) return { error: 'الحركة مش معروفة' }

  try {
    if (id) await updateEntry(actor, id, parsed.data)
    else await addEntry(actor, parsed.data)
  } catch (error) {
    return { error: `ماتحفظش: ${error instanceof Error ? error.message : String(error)}` }
  }
  await audit(actor, id ? 'update' : 'create', { after: { ledger: id ?? 'new', ...parsed.data } })
  revalidatePath('/dashboard/finance/ledger')
  return { ok: true, message: id ? 'اتعدّلت الحركة' : 'اتضافت الحركة' }
}

export async function deleteEntryAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  let actor
  try {
    actor = await requireAdmin()
  } catch {
    return { error: 'الصفحة دي للأدمن بس.' }
  }

  const id = String(form.get('id') ?? '')
  if (!uuid.safeParse(id).success) return { error: 'الحركة مش معروفة' }
  if (form.get('confirm') !== '1') return { error: 'علّم على «متأكد» الأول.' }

  try {
    await deleteEntry(id)
  } catch (error) {
    return { error: `ماتمسحتش: ${error instanceof Error ? error.message : String(error)}` }
  }
  await audit(actor, 'delete', { before: { ledger: id } })
  revalidatePath('/dashboard/finance/ledger')
  return { ok: true, message: 'اتمسحت' }
}
