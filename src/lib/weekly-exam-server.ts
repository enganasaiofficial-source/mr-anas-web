import 'server-only'
import { getUnitExamStore, type Attempt } from '@/lib/unit-exam-store'
import { getWeeklyExamStore, type WeeklyResult } from '@/lib/weekly-exam-store'
import { markInstant, discountBalance } from '@/lib/weekly-exam-grade'
import { answersHash, receiptCode } from '@/lib/unit-exam-server'
import { LESSON_NAMES, WEEKLY, WEEKLY_EXAMS, type WeeklyExam, type WeeklyVersion } from '@/content/weekly-exams'
import { countsForDiscount, paperBySlug, papersOf, roleOf, type Role } from '@/lib/weekly-exam-versions'
import type { AnswerValue } from '@/components/unit-exam/types'

/**
 * Server steps shared by the weekly-exam routes: closing an attempt and marking
 * it, the order rule, and what a student is allowed to see of a result.
 */
const GRACE_MS = 60_000

/** Handed in, or the clock ran out. */
export function attemptOver(a: Attempt, now = Date.now()): boolean {
  return Boolean(a.submitted_at) || now > Date.parse(a.ends_at) + GRACE_MS
}

/**
 * Closes the attempt (if still open) and writes the instant mark (if not yet
 * written). Safe to call twice: a second call returns what the first wrote.
 * Used on hand-in, and lazily when a student whose page closed comes back.
 */
export async function finishAttempt(
  a: Attempt,
  net: string | null,
): Promise<{ attempt: Attempt; result: WeeklyResult | null }> {
  const store = getUnitExamStore()
  const weekly = getWeeklyExamStore()
  const answers = await store.getAnswers(a.id)

  let attempt = a
  if (!a.submitted_at) {
    const now = new Date()
    const patch = {
      submitted_at: now.toISOString(),
      end_reason: (now.getTime() > Date.parse(a.ends_at) + GRACE_MS ? 'timeout' : 'submitted') as Attempt['end_reason'],
      receipt_code: receiptCode(),
      final_hash: answersHash(answers),
    }
    await store.updateAttempt(a.id, patch)
    await store.addEvent(a.id, 'submit', net, { answers: answers.length })
    attempt = { ...a, ...patch }
  }

  const existing = await weekly.getResult(a.id)
  if (existing) return { attempt, result: existing }

  const key = await weekly.getKey(a.exam_slug)
  if (!key) return { attempt, result: null } // marked later, from the dashboard export

  const byId: Record<string, AnswerValue | null> = {}
  for (const r of answers) byId[r.question_id] = r.value
  const m = markInstant(key, byId)
  const result = await weekly.insertResult({
    attempt_id: a.id,
    exam_slug: a.exam_slug,
    phone: a.phone,
    auto_score: m.autoScore,
    auto_max: m.autoMax,
    pending_terms: m.pendingTerms,
    wrong_by_lesson: m.wrongByLesson,
    max_score: m.maxScore,
  })
  return { attempt, result }
}

/** The exam before this one, if the student has to finish it first. */
export function previousExam(exam: WeeklyExam): WeeklyExam | null {
  return WEEKLY_EXAMS.find((e) => e.n === exam.n - 1) ?? null
}

/** Every attempt of one number in one week (one or two versions). */
export async function weekAttempts(exam: WeeklyExam, phone: string): Promise<Attempt[]> {
  const store = getUnitExamStore()
  const found = await Promise.all(papersOf(exam).map((p) => store.findAttempt(p.slug, phone)))
  return found.filter((a) => a !== null)
}

/** What the student sees: marks and the lessons to revise; the answers come in the PDF report. */
export type PublicResult = {
  autoScore: number
  autoMax: number
  pendingTerms: number
  wrong: { lesson: string; name: string; count: number }[]
  essayScore: number | null
  essayMax: number
  total: number | null
  maxScore: number
  qualifies: boolean
  finalized: boolean
  version: WeeklyVersion
  role: Role
}

/** `week`: this student's attempts in the same week, which decide exam or training. */
export function publicResult(r: WeeklyResult, week: Attempt[]): PublicResult {
  return {
    autoScore: r.auto_score,
    autoMax: r.auto_max,
    pendingTerms: r.pending_terms.length,
    wrong: Object.entries(r.wrong_by_lesson)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([lesson, count]) => ({ lesson, name: LESSON_NAMES[lesson] ?? lesson, count })),
    essayScore: r.essay_score,
    essayMax: r.max_score - r.auto_max,
    total: r.total,
    maxScore: r.max_score,
    qualifies: r.qualifies && countsForDiscount(r.exam_slug, week),
    finalized: Boolean(r.finalized_at),
    version: paperBySlug(r.exam_slug)?.version ?? 'hard',
    role: roleOf(r.exam_slug, week),
  }
}

/** The student's discount right now. */
export async function balanceFor(phone: string, results?: WeeklyResult[]) {
  const weekly = getWeeklyExamStore()
  const rs = results ?? (await weekly.resultsByPhone(phone))
  const spent = (await weekly.redemptionsByPhone(phone)).flatMap((r) => r.exam_slugs)
  const qualifying: string[] = []
  for (const r of rs.filter((x) => x.qualifies)) {
    const exam = paperBySlug(r.exam_slug)?.exam
    if (countsForDiscount(r.exam_slug, exam?.easySlug ? await weekAttempts(exam, phone) : [])) qualifying.push(r.exam_slug)
  }
  return discountBalance(qualifying, spent, WEEKLY.discountPerExam, WEEKLY.discountCap)
}
