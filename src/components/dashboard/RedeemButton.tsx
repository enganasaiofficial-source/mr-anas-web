'use client'

import { useActionState, useState } from 'react'
import { redeemAction } from '@/app/dashboard/weekly-exam/actions'
import { toArabicDigits } from '@/lib/arabic'

/** «اتصرف» on a student's discount balance — asks once before writing it. */
export function RedeemButton({ phone, percent }: { phone: string; percent: number }) {
  const [open, setOpen] = useState(false)
  const [state, action, pending] = useActionState(redeemAction, {})

  if (state.ok) {
    return <span className="text-xs font-bold text-emerald-300">✓ اتصرف {toArabicDigits(state.percent ?? percent)}٪</span>
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="rounded border border-gold/50 px-2.5 py-1 text-xs font-bold text-gold hover:bg-gold/10">
        اتصرف
      </button>
    )
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="phone" value={phone} />
      <input name="note" placeholder="على أنهي باقة؟" aria-label="الخصم اتصرف على إيه"
        className="w-36 rounded border border-navy-line bg-navy-deep px-2 py-1 text-xs text-ink" />
      <button type="submit" disabled={pending} className="rounded bg-gold px-2.5 py-1 text-xs font-extrabold text-navy-deep">
        {pending ? '…' : `أكّد ${toArabicDigits(percent)}٪`}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="text-xs text-ink-faint">إلغاء</button>
      {state.error && <span className="w-full text-xs text-red-300">{state.error}</span>}
    </form>
  )
}
