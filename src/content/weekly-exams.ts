/**
 * The weekly comprehensive exam (امتحان الجمعة الشامل) — the one place its
 * schedule and rules live.
 *
 * Plan: mr-anas-hq/brain/plans/2026-12-weekly-comprehensive-exam/plan.md
 *
 * Owner (2026-12-08):
 *  - A new exam every Friday at 20:00 Cairo, harder than the one before, on
 *    everything taught so far. Every exam stays open until the end of the term.
 *  - In order: an exam opens for a student only after they finished the one
 *    before it (handed in, or their time ran out).
 *  - 40 questions, 60 minutes, 70 marks: 28 mcq + 6 term = 40 marked on the
 *    spot; 6 essays = 30 marked by the owner and Claude from time to time.
 *  - One attempt per phone per exam. After handing in: the instant mark and
 *    which lessons the mistakes were in. Once the essays are marked, a PDF report
 *    with the right answers (owner, 2026-12-19; before that answers were never shown).
 *  - 90% of 70 or more → 5% discount, adding up exam after exam, capped at 50%,
 *    spent once on any package (the team marks it spent on the dashboard).
 *
 * Owner (2026-12-26): from week 4, two versions a week. The student takes one as
 * the exam and the other opens afterwards as training; the discount is for the
 * hard version only. The easy version needs no earlier exam, so a new student
 * can begin with it (lib/weekly-exam-versions.ts).
 *
 * Egypt is on standard time (+02:00) all of December and January.
 */
export type WeeklyVersion = 'easy' | 'hard'

export type WeeklyExam = {
  /** The hard version — the only one in weeks 1 to 3. */
  slug: string
  /** The easy version, from week 4. */
  easySlug?: string
  n: number
  title: string
  scope: string
  opensAt: string
}

export const WEEKLY_EXAMS: WeeklyExam[] = [
  {
    slug: 'weekly-01',
    n: 1,
    title: 'امتحان الجمعة الشامل · الأسبوع ١',
    scope: 'الوحدات ١ و٢ و٣، والدرسين ٤-١ و٤-٢',
    opensAt: '2026-12-11T20:00:00+02:00',
  },
  {
    slug: 'weekly-02',
    n: 2,
    title: 'امتحان الجمعة الشامل · الأسبوع ٢',
    scope: 'الوحدات ١ و٢ و٣، والدروس ٤-١ و٤-٢ و٤-٣',
    opensAt: '2026-12-18T20:00:00+02:00',
  },
  {
    slug: 'weekly-03',
    n: 3,
    title: 'امتحان الجمعة الشامل · الأسبوع ٣',
    scope: 'الترم الأول كله: الوحدات ١ و٢ و٣ و٤',
    opensAt: '2026-12-25T20:00:00+02:00',
  },
  {
    slug: 'weekly-04',
    easySlug: 'weekly-04e',
    n: 4,
    title: 'امتحان الجمعة الشامل · الأسبوع ٤',
    scope: 'الترم الأول كله: الوحدات ١ و٢ و٣ و٤',
    opensAt: '2027-01-01T20:00:00+02:00',
  },
]

export const WEEKLY = {
  grade: 'الصف الثاني بكالوريا · البرمجة والذكاء الاصطناعي',
  minutes: 90,
  questions: 40,
  marks: 70,
  instantMarks: 40,
  essayMarks: 30,
  /** Every weekly exam takes no new attempt after this (end of term 1). */
  closesAt: '2027-01-31T23:59:00+02:00',
  /** Discount rule. */
  qualifyRatio: 0.9,
  discountPerExam: 5,
  discountCap: 50,
} as const

export const LESSON_NAMES: Record<string, string> = {
  '1-1': 'تطوّر تكنولوجيا المعلومات والتحوّل الاجتماعي',
  '1-2': 'كيف يعمل الذكاء الاصطناعي',
  '1-3': 'الذكاء الاصطناعي في الحياة اليومية والصناعة',
  '1-4': 'القضايا الأخلاقية المتعلقة بالذكاء الاصطناعي',
  '2-1': 'تقنيات التشفير والمصادقة',
  '2-2': 'تصميم أمان الشبكات',
  '2-3': 'الاستجابة للحوادث وإدارة المخاطر',
  '3-1': 'البنية العامة لتطبيقات الويب',
  '3-2': 'طرق اتصال تطبيقات الويب',
  '3-3': 'أساسيات تقنية الواجهة الأمامية',
  '4-1': 'أنواع الوسائط وخصائصها',
  '4-2': 'تصميم المعلومات وتجربة المستخدم للمواقع الإلكترونية',
  '4-3': 'طرق تقييم المواقع الإلكترونية',
  '4-4': 'عملية التحسين التكراري للمواقع الإلكترونية',
}

export const WEEKLY_RULES: string[] = [
  'الوقت ساعة ونص، وبيبدأ أول ما تدوس «ابدأ».',
  'من الأسبوع ٤ كل امتحان له نسختين: سهلة وصعبة. بتختار واحدة تمتحنها، والاختيار نهائي.',
  'بعد ما تسلّم، النسخة التانية بتفتح لك تدريب: بيتصحح فيها الاختيار والمصطلح بس، ومن غير خصم.',
  'محاولة واحدة بس لكل رقم في كل نسخة.',
  'النسخة السهلة بتفتح لأي حد. والنسخة الصعبة بالترتيب: بتفتح بعد ما تخلّص امتحان الأسبوع اللي قبلها.',
  'لو النت قطع أو الموبايل قفل، ادخل تاني بنفس الاسم والرقم: هتلاقي إجاباتك، والوقت ماشي.',
  'النسخ واللصق ممنوعين، وخروجك من صفحة الامتحان بيتسجّل.',
  'الاختيار والمصطلح بيتصححوا أول ما تسلّم. والمقالي بيتصحح بعدين، ودرجته والإجمالي بيظهروا في نفس الصفحة.',
  'اللي يجيب ٩٠٪ أو أكتر في النسخة الصعبة ياخد خصم ٥٪، والخصم بيتجمع من كل امتحان لحد ٥٠٪، ويتصرف مرة واحدة على أي باقة.',
]

export const VERSION_NAMES: Record<WeeklyVersion, string> = { easy: 'النسخة السهلة', hard: 'النسخة الصعبة' }

export type WeeklyPhase = 'before' | 'open' | 'closed'

/** Where one weekly exam stands at a given instant (server time). */
export function weeklyPhase(exam: WeeklyExam, now: number): WeeklyPhase {
  // Local testing only: WEEKLY_EXAM_FORCE_OPEN=1 opens every exam on the owner's machine.
  if (process.env.NODE_ENV !== 'production' && process.env.WEEKLY_EXAM_FORCE_OPEN === '1') return 'open'
  if (now < Date.parse(exam.opensAt)) return 'before'
  if (now < Date.parse(WEEKLY.closesAt)) return 'open'
  return 'closed'
}
