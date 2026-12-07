'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { normalizePhone, EG_MOBILE } from '@/lib/phone'
import { getWeeklyExamStore } from '@/lib/weekly-exam-store'
import { balanceFor } from '@/lib/weekly-exam-server'

/**
 * «اتصرف»: the student used their weekly-exam discount on a package.
 *
 * Any signed-in team member can do it (owner, 2026-12-08) — they are the ones
 * taking the payment. The balance is recomputed HERE, never taken from the
 * form, and the exams it came from are written with the redemption, so they
 * can never count twice. Who pressed it is recorded.
 */
const Input = z.object({
  phone: z.string().max(30),
  note: z.string().trim().max(200).optional(),
})

export async function redeemAction(
  _prev: { ok?: boolean; error?: string; percent?: number },
  formData: FormData,
): Promise<{ ok?: boolean; error?: string; percent?: number }> {
  const user = await requireUser()
  const parsed = Input.safeParse({ phone: formData.get('phone'), note: formData.get('note') ?? undefined })
  if (!parsed.success) return { error: 'البيانات ناقصة' }
  const phone = normalizePhone(parsed.data.phone)
  if (!EG_MOBILE.test(phone)) return { error: 'الرقم مش صحيح' }

  const balance = await balanceFor(phone)
  if (balance.percent <= 0) return { error: 'مفيش رصيد خصم للرقم ده' }

  await getWeeklyExamStore().addRedemption({
    phone,
    percent: balance.percent,
    exam_slugs: balance.exams,
    note: parsed.data.note || null,
    by_user: user.email,
  })
  revalidatePath('/dashboard/weekly-exam')
  return { ok: true, percent: balance.percent }
}
