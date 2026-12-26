import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getUnitExamStore } from '@/lib/unit-exam-store'
import { netHash, readPass } from '@/lib/unit-exam-server'
import { finishAttempt, publicResult, weekAttempts } from '@/lib/weekly-exam-server'
import { paperBySlug } from '@/lib/weekly-exam-versions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * The hand-in of a weekly exam: the attempt is closed exactly like the unit
 * exam (receipt + fingerprint), then the multiple choice and the terms are
 * marked against the key kept in Supabase. The response carries the mark and
 * the lessons with mistakes — never which answer was right.
 *
 * Calling it twice returns the same receipt and the same mark.
 */
const Body = z.object({ token: z.string().max(2000) })

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 })

  const pass = readPass(parsed.data.token)
  const exam = pass && paperBySlug(pass.slug)?.exam
  if (!pass || !exam) return NextResponse.json({ ok: false, reason: 'bad_pass' }, { status: 401 })

  const attempt = await getUnitExamStore().getAttempt(pass.aid)
  if (!attempt) return NextResponse.json({ ok: false, reason: 'bad_pass' }, { status: 401 })

  const done = await finishAttempt(attempt, netHash(req))
  return NextResponse.json({
    ok: true,
    receipt: done.attempt.receipt_code,
    at: done.attempt.submitted_at,
    result: done.result ? publicResult(done.result, await weekAttempts(exam, attempt.phone)) : null,
  })
}
