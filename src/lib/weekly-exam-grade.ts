import { normalizeArabic } from '@/lib/arabic'
import type { AnswerValue } from '@/components/unit-exam/types'

/**
 * Instant marking of a weekly exam: multiple choice and terms only. Essays wait
 * for the weekly marking by a person.
 *
 * A term that does not match any accepted spelling is NOT counted wrong — it
 * goes to `pending` for a person to read (owner's rule: never fail a student
 * on a spelling the list missed). It is left out of `wrongByLesson` too.
 *
 * Pure: no database, no clock — so it is the same function in the tests, the
 * submit route, and any re-marking later.
 */
export type KeyItem =
  | { id: string; type: 'mcq'; lesson: string; marks: number; answer: number }
  | { id: string; type: 'term'; lesson: string; marks: number; accept: string[] }
  | { id: string; type: 'essay'; lesson: string; marks: number }

export type WeeklyKey = { slug: string; items: KeyItem[] }

export type InstantMark = {
  autoScore: number
  autoMax: number
  pendingTerms: string[]
  wrongByLesson: Record<string, number>
  essayMax: number
  maxScore: number
}

/** Folds what a student may type differently: hamza, ta marbuta, case, spaces, brackets, punctuation. */
export function foldTerm(s: string): string {
  return normalizeArabic(s)
    .replace(/[()\[\]{}«»"'`.,،:;!?؟\-_/\\]/g, ' ')
    .trim()
    .replace(/^ال(?=\S)/, '') // «الهلوسة» = «هلوسة»
    .replace(/\s+/g, '')
}

export function markInstant(key: WeeklyKey, answers: Record<string, AnswerValue | null | undefined>): InstantMark {
  let autoScore = 0
  let autoMax = 0
  let essayMax = 0
  const pendingTerms: string[] = []
  const wrongByLesson: Record<string, number> = {}
  const wrong = (lesson: string) => (wrongByLesson[lesson] = (wrongByLesson[lesson] ?? 0) + 1)

  for (const item of key.items) {
    const v = answers[item.id]
    if (item.type === 'essay') {
      essayMax += item.marks
      continue
    }
    autoMax += item.marks
    if (item.type === 'mcq') {
      if (v === item.answer) autoScore += item.marks
      else wrong(item.lesson)
      continue
    }
    // term
    const typed = typeof v === 'string' ? foldTerm(v) : ''
    if (!typed) {
      wrong(item.lesson)
      continue
    }
    const accepted = new Set(item.accept.map(foldTerm))
    if (accepted.has(typed)) autoScore += item.marks
    else pendingTerms.push(item.id)
  }

  return { autoScore, autoMax, pendingTerms, wrongByLesson, essayMax, maxScore: autoMax + essayMax }
}

/** Discount balance from the final results: 5% per qualifying exam not yet spent, capped. */
export function discountBalance(
  qualifying: string[],
  spent: string[],
  perExam: number,
  cap: number,
): { percent: number; exams: string[] } {
  const used = new Set(spent)
  const exams = qualifying.filter((s) => !used.has(s))
  return { percent: Math.min(cap, exams.length * perExam), exams }
}
