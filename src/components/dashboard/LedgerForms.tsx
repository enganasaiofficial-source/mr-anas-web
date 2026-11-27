'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { deleteEntryAction, saveEntryAction } from '@/app/dashboard/finance/ledger/actions'
import type { ActionState } from '@/app/dashboard/actions'
import { DIRECTION_LABELS, PARTIES, STATUS_LABELS, type LedgerEntry } from '@/lib/ledger'

/**
 * The add/edit form for one line of كشف الحساب, and its delete form. Delete
 * asks for a tick instead of a browser dialog, so it works the same on a phone.
 */

const box =
  'w-full min-h-[2.5rem] rounded border border-navy-line bg-navy px-3 py-2 text-sm text-ink ' +
  'transition-[border-color,box-shadow] duration-200 focus:border-gold ' +
  'focus:shadow-[0_0_0_3px_rgba(203,163,82,0.14)] focus:outline-none'

const Label = ({ text, children }: { text: string; children: React.ReactNode }) => (
  <label className="block">
    <span className="mb-1 block text-xs font-bold text-ink-muted">{text}</span>
    {children}
  </label>
)

function Submit({ label, danger }: { label: string; danger?: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className={
        danger
          ? 'min-h-[2.5rem] rounded border border-red-500/50 px-4 text-sm font-bold text-red-300 transition-colors duration-200 hover:bg-red-500/10 disabled:opacity-60'
          : 'min-h-[2.5rem] rounded bg-gold px-5 text-sm font-extrabold text-navy transition-[background-color,opacity] duration-200 hover:bg-gold-deep hover:text-ink disabled:opacity-60'
      }
    >
      {pending ? 'لحظة…' : label}
    </button>
  )
}

function Result({ state }: { state: ActionState }) {
  if (state.error)
    return (
      <p role="alert" className="text-sm font-semibold text-red-300">
        {state.error}
      </p>
    )
  if (state.message) return <p className="text-sm font-semibold text-gold">{state.message}</p>
  return null
}

export function EntryForm({ entry, today }: { entry?: LedgerEntry; today: string }) {
  const [state, action] = useActionState<ActionState, FormData>(saveEntryAction, {})
  const listId = `parties-${entry?.id ?? 'new'}`

  return (
    <form action={action} className="grid gap-3">
      {entry && <input type="hidden" name="id" value={entry.id} />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
        <Label text="التاريخ">
          <input
            name="date"
            type="date"
            required
            defaultValue={entry?.date ?? today}
            dir="ltr"
            className={box}
          />
        </Label>
        <Label text="الجهة">
          <input
            name="party"
            type="text"
            required
            list={listId}
            defaultValue={entry?.party ?? 'Code Up'}
            className={box}
          />
          <datalist id={listId}>
            {PARTIES.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </Label>
        <Label text="النوع">
          <select name="direction" defaultValue={entry?.direction ?? 'in'} className={box}>
            {Object.entries(DIRECTION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Label>
        <Label text="المبلغ (جنيه)">
          <input
            name="amount"
            type="number"
            required
            min={0}
            step="0.01"
            defaultValue={entry?.amount ?? ''}
            dir="ltr"
            className={box}
          />
        </Label>
        <Label text="الحالة">
          <select name="status" defaultValue={entry?.status ?? 'due'} className={box}>
            <option value="due">
              {STATUS_LABELS.in.due} / {STATUS_LABELS.out.due}
            </option>
            <option value="done">
              {STATUS_LABELS.in.done} / {STATUS_LABELS.out.done}
            </option>
            <option value="deferred">{STATUS_LABELS.in.deferred}</option>
          </select>
        </Label>
        <Label text="الفترة">
          <input
            name="period"
            type="text"
            placeholder="مثلًا 1/11 – 30/11"
            defaultValue={entry?.period ?? ''}
            className={box}
          />
        </Label>
      </div>
      <Label text="ملاحظة">
        <input name="note" type="text" defaultValue={entry?.note ?? ''} className={box} />
      </Label>
      <div className="flex flex-wrap items-center gap-4">
        <Submit label={entry ? 'احفظ التعديل' : 'ضيف الحركة'} />
        <Result state={state} />
      </div>
    </form>
  )
}

export function DeleteEntry({ id }: { id: string }) {
  const [state, action] = useActionState<ActionState, FormData>(deleteEntryAction, {})
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="id" value={id} />
      <label className="flex items-center gap-2 text-xs text-ink-muted">
        <input type="checkbox" name="confirm" value="1" className="h-4 w-4 accent-red-400" />
        متأكد إني عايز أمسح الحركة دي
      </label>
      <Submit label="امسح" danger />
      <Result state={state} />
    </form>
  )
}
