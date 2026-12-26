import { WEEKLY_EXAMS, type WeeklyExam, type WeeklyVersion } from '@/content/weekly-exams'

/**
 * Two versions of one week (owner, 2026-12-26): the student picks ONE as the
 * exam; the other opens afterwards as training.
 *
 * Which one was the exam is read from the attempts, not stored twice: the
 * attempt that started first is the exam. Pure functions, no database.
 */
export type Paper = { exam: WeeklyExam; version: WeeklyVersion; slug: string }
export type Role = 'exam' | 'training'
type Started = { exam_slug: string; started_at: string }

/** The papers of one week, easy first (the order they are shown in). */
export function papersOf(exam: WeeklyExam): Paper[] {
  const hard: Paper = { exam, version: 'hard', slug: exam.slug }
  return exam.easySlug ? [{ exam, version: 'easy', slug: exam.easySlug }, hard] : [hard]
}

export const WEEKLY_PAPERS: Paper[] = WEEKLY_EXAMS.flatMap(papersOf)

export function paperBySlug(slug: string): Paper | undefined {
  return WEEKLY_PAPERS.find((p) => p.slug === slug)
}

/** The slug the student took as the exam of this week, or null if none yet. */
export function examSlugOf(exam: WeeklyExam, attempts: Started[]): string | null {
  const slugs = papersOf(exam).map((p) => p.slug)
  const mine = attempts.filter((a) => slugs.includes(a.exam_slug))
  if (!mine.length) return null
  return mine.reduce((a, b) => (Date.parse(b.started_at) < Date.parse(a.started_at) ? b : a)).exam_slug
}

export function roleOf(slug: string, attempts: Started[]): Role {
  const paper = paperBySlug(slug)
  if (!paper) return 'exam'
  const first = examSlugOf(paper.exam, attempts)
  return first === null || first === slug ? 'exam' : 'training'
}

/** The 5% is for the hard version, taken as the exam. Training never earns it. */
export function countsForDiscount(slug: string, attempts: Started[]): boolean {
  return paperBySlug(slug)?.version !== 'easy' && roleOf(slug, attempts) === 'exam'
}
