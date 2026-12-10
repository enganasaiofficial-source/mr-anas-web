import { GRADES, type Grade } from '@/content/site'
import { HOMEWORK, totalMarks as homeworkMarks } from '@/content/homework'
import { SUMMARIES } from '@/content/summaries'
import { site } from '@/content/site'
import { toArabicDigits } from '@/lib/arabic'

/**
 * الدروس — the lesson, as the student experiences it.
 *
 * Before this, the site was organised by ARTEFACT: every summary on one page,
 * every homework on another, every exam on a third. That is how the content was
 * built, not how it is used. A student does not want "all the summaries" — they
 * want Tuesday's lesson: watch it, revise it, do the homework, sit the test. To
 * follow one lesson through they had to visit three different tabs and know
 * which item on each belonged together.
 *
 * So the lesson is now the unit, and this file is what ties the four pieces
 * together. The old pages still work — links have been shared on WhatsApp and
 * must not rot — but nothing sends a student to them any more.
 *
 * NOTE this is deliberately NOT `server-only`: it holds a video id and three
 * slugs, nothing secret. The answer keys stay behind `homework.ts` and
 * `exams.ts`, both of which are server-only and stay that way.
 */

export type Lesson = {
  /** URL segment, unique within its grade: /lessons/second-bacc/lecture-1 */
  slug: string
  grade: Grade
  /** Position in the course, shown as the step number. */
  n: number
  /**
   * The unit (الوحدة) it belongs to — the grade page is grouped by it. Absent
   * on a practical: Qureo runs beside the units, not inside one.
   */
  unit?: number
  /** «المحاضرة الأولى» — what the teacher calls it. */
  eyebrow: string
  /** What the lesson is actually about, in the student's words. */
  title: string
  /** One line on why it matters, for the card. */
  blurb: string
  /**
   * Optional only for a unit review: its page and its bank go up before the
   * video does, so the bank is ready the moment the review is published. A
   * lecture always has one — it goes up because its video exists.
   */
  youtubeId?: string

  /**
   * Absent: a lecture. `'review'`: a unit review — the free YouTube revision of
   * a whole unit, with the unit's question bank attached. It has four steps, not
   * five, and it is not a teaching week: `weeks.ts` skips it, so it never
   * becomes a homework checked at the door.
   *
   * `'practical'`: a practical session — a Qureo platform review on video, a
   * Tofas-style bank, and its booklet. Three steps, and not a teaching week
   * either: `weeks.ts` counts only lectures.
   *
   * `'codeup'`: a second-bacc lecture from October 2026 on, published on Code
   * Up only. Its card is here so the course does not look as if it stopped at
   * lecture 4: the steps send the student to Code Up, to the free interactive
   * page, and to the unit booklet. No video on the site, by design.
   */
  kind?: 'review' | 'practical' | 'codeup'

  /**
   * The three slugs, each optional ON PURPOSE.
   *
   * A lesson goes up the moment its video exists; the summary, homework and
   * exam land over the following days. Modelling them as optional is what lets
   * the page say "الفيديو جاهز، الواجب لسه" honestly instead of either hiding
   * the lesson or linking to a 404.
   */
  summarySlug?: string
  homeworkSlug?: string
  examSlug?: string

  /**
   * The lecture's printed booklet (الملزمة) as a PDF.
   *
   * Optional for the same reason as the three slugs above: a booklet is
   * scanned and uploaded after the lesson, so the step can say "لسه" instead
   * of linking to nothing.
   */
  bookletUrl?: string

  /**
   * A unit review only: the worked answers to the ministry's assessment book
   * (كتاب التقييمات) as a PDF. Free for every student. It is NOT the answer key
   * to our own bank — that stays behind `homework.ts`, server-only.
   */
  answerKeyUrl?: string

  /**
   * A practical only: the video on getting into the platform, for the student
   * stuck before the first exercise. A line under the path, not a step in it.
   */
  platformHelpUrl?: string

  /** The lesson's interactive page under /interactive, when it is published. */
  interactiveUrl?: string
}

/** The slug used in URLs for a grade — `first_sec` is not a nice URL. */
export const GRADE_SLUG: Record<Grade, string> = {
  first_sec: 'first-sec',
  second_bacc: 'second-bacc',
}

const GRADE_BY_SLUG: Record<string, Grade> = Object.fromEntries(
  Object.entries(GRADE_SLUG).map(([g, s]) => [s, g as Grade]),
) as Record<string, Grade>

export function gradeFromSlug(slug: string): Grade | undefined {
  return GRADE_BY_SLUG[slug]
}

export function gradeLabel(grade: Grade): string {
  return GRADES.find((g) => g.value === grade)?.label ?? grade
}

/**
 * Titles come from the videos themselves rather than being retyped, trimmed to
 * the part a student needs. The full YouTube titles carry the year, the channel
 * conventions and the word "شرح + حل" — right for search, noise on a page whose
 * heading already says which lesson it is.
 */
export const LESSONS: readonly Lesson[] = [
  // ── تانية بكالوريا ────────────────────────────────────────────────────────
  {
    slug: 'lecture-1',
    grade: 'second_bacc',
    unit: 1,
    n: 1,
    eyebrow: 'المحاضرة الأولى',
    title: 'تطوّر تكنولوجيا المعلومات والتحوّل الاجتماعي',
    blurb: 'من الصمامات المفرغة للحوسبة الكمومية، وإزاي كل نقلة غيّرت شكل حياتنا.',
    youtubeId: 'NHQFnpP84PE',
    summarySlug: 'second-bacc-lecture-1',
    homeworkSlug: 'second-bacc-lecture-1',
    examSlug: 'second-bacc-week-1',
    bookletUrl:
      'https://drive.google.com/file/d/1qI7Gm5zzdfXDiREFToNJxvDe7gb5KEgR/view?usp=drive_link',
  },
  {
    slug: 'lecture-2',
    grade: 'second_bacc',
    unit: 1,
    n: 2,
    eyebrow: 'المحاضرة الثانية',
    title: 'كيف يعمل الذكاء الاصطناعي',
    blurb: 'AI و ML و DL و التوليدي — مين جوّه مين، وليه الفرق ده بيتسأل في الامتحان.',
    youtubeId: 'jKc5wAX9Mv8',
    summarySlug: 'second-bacc-lecture-2',
    homeworkSlug: 'second-bacc-lecture-2',
    examSlug: 'second-bacc-week-2',
    bookletUrl:
      'https://drive.google.com/file/d/1HDdEdUxbTsmsmEc9k0P2vKWAQ_DF_Dgm/view?usp=drive_link',
  },
  {
    slug: 'lecture-3',
    grade: 'second_bacc',
    unit: 1,
    n: 3,
    eyebrow: 'المحاضرة الثالثة',
    title: 'الذكاء الاصطناعي في الحياة اليومية والصناعة',
    blurb:
      'AI شغّال فين فعلًا — التوصيات والترجمة والمصانع والمستشفيات — وبيبرع في إيه، وإيه اللي يتطلب حذر.',
    youtubeId: 'Lweb2IodrqQ',
    summarySlug: 'second-bacc-lecture-3',
    homeworkSlug: 'second-bacc-lecture-3',
    examSlug: 'second-bacc-week-3',
    bookletUrl:
      'https://drive.google.com/file/d/1YbRHa0DWyW1RSTmcDlOoj7buoeaNhIWm/view?usp=drive_link',
  },
  {
    slug: 'lecture-4',
    grade: 'second_bacc',
    unit: 1,
    n: 4,
    eyebrow: 'المحاضرة الرابعة',
    title: 'القضايا الأخلاقية المتعلقة بالذكاء الاصطناعي',
    blurb:
      'لو بيانات التدريب متحيزة النظام بيكرر تحيزها — التحيز والخصوصية ومين المسؤول، والمبادئ اللي تحكم استخدامه.',
    youtubeId: 'HMLv05wfJj4',
    summarySlug: 'second-bacc-lecture-4',
    homeworkSlug: 'second-bacc-lecture-4',
    examSlug: 'second-bacc-week-4',
    bookletUrl:
      'https://drive.google.com/file/d/1M2cpmseXqaBWJnYex0Pmo46V77bM7yJx/view?usp=drive_link',
  },
  {
    slug: 'unit-1-review',
    grade: 'second_bacc',
    unit: 1,
    // Between lecture 4 and lecture 5 in course order; not a week number.
    n: 4.5,
    kind: 'review',
    eyebrow: 'مراجعة الوحدة الأولى',
    title: 'تكنولوجيا المعلومات والمجتمع — الوحدة كاملة',
    blurb:
      'الدروس الأربعة في مراجعة واحدة، وحل كل أسئلة كتاب التقييمات، ومعاها بنك ١٠٠ سؤال بأفكار متقدمة وتصحيح فوري.',
    youtubeId: '02USRaT-Zm8',
    homeworkSlug: 'second-bacc-unit-1-bank',
    answerKeyUrl:
      'https://drive.google.com/file/d/1_6w63vNgx8ONJZQQTDEm-KIRDBicLpT4/view?usp=drive_link',
    bookletUrl:
      'https://drive.google.com/file/d/1UpyIKfNviAIPPf2RByik09BvSSd-ZITv/view?usp=drive_link',
  },
  {
    slug: 'practical-1',
    grade: 'second_bacc',
    // After the unit 1 review and before lecture 5 in course order; not a week number.
    n: 4.7,
    kind: 'practical',
    eyebrow: 'العملي الأول · منصة كيريو',
    title: 'مراجعة كيريو JavaScript — الفصول من ١ لـ ٣٠',
    blurb:
      'الـ٣٠ فصل في فيديو واحد مقسومين ٩ محاور، ومعاهم بنك ٢٥ سؤال على نمط توفاس بتصحيح فوري، والملزمة PDF مجانًا.',
    youtubeId: '1wEqUXtlyMk',
    homeworkSlug: 'second-bacc-practical-1-tofas',
    bookletUrl:
      'https://drive.google.com/file/d/1gNyaklz80ww0jY3gxXasHnA24pVAlJd7/view?usp=drive_link',
    platformHelpUrl: 'https://youtu.be/zjIHczoedKc',
  },

  {
    slug: 'lecture-5',
    grade: 'second_bacc',
    unit: 2,
    n: 5,
    kind: 'codeup',
    eyebrow: 'المحاضرة الخامسة · الدرس ٢-١',
    title: 'تقنيات التشفير والمصادقة',
    blurb: 'HTTPS والتشفير، والمصادقة وأنواعها، وإزاي بنركّب طرق الأمان مع بعض — والمحاضرة كاملة على كود أب.',
    interactiveUrl: '/interactive/second-bacc/encryption-and-authentication',
    bookletUrl: '/files/booklets/second-bacc-unit-2.pdf',
  },
  {
    slug: 'lecture-6',
    grade: 'second_bacc',
    unit: 2,
    n: 6,
    kind: 'codeup',
    eyebrow: 'المحاضرة السادسة · الدرس ٢-٢',
    title: 'تصميم أمان الشبكات',
    blurb: 'جدار الحماية والـVPN والـDMZ، والدفاع في العمق ونهج انعدام الثقة — والمحاضرة كاملة على كود أب.',
    interactiveUrl: '/interactive/second-bacc/network-security-design',
    bookletUrl: '/files/booklets/second-bacc-unit-2.pdf',
  },
  {
    slug: 'lecture-7',
    grade: 'second_bacc',
    unit: 2,
    n: 7,
    kind: 'codeup',
    eyebrow: 'المحاضرة السابعة · الدرس ٢-٣',
    title: 'الاستجابة للحوادث وإدارة المخاطر',
    blurb: 'الحادث الأمني ومراحل الاستجابة ليه، وتقييم المخاطر بالمصفوفة — والمحاضرة كاملة على كود أب.',
    interactiveUrl: '/interactive/second-bacc/incident-response-and-risk',
    bookletUrl: '/files/booklets/second-bacc-unit-2.pdf',
  },
  {
    slug: 'unit-2-review',
    grade: 'second_bacc',
    unit: 2,
    // After lecture 7 in course order; not a week number.
    n: 7.5,
    kind: 'review',
    eyebrow: 'مراجعة الوحدة الثانية',
    title: 'الأمن السيبراني — الوحدة كاملة',
    blurb:
      'الدروس التلاتة في مراجعة واحدة: ١٧ نقطة بترتيب الكتاب، وبعد كل نقطة أسئلة الوزارة ونموذج الإجابة، وشرح أطول لأصعب النقاط.',
    youtubeId: 'nm_7z1Lqbwk',
    homeworkSlug: 'second-bacc-unit-2-workshop',
    answerKeyUrl: '/files/answers/second-bacc/unit-2.pdf',
    // The review's own student PDF (34 pages: the 17 points + the answers at the
    // end), built in mr-anas-hq, curriculum/second-bacc/u2-cybersecurity/r02-unit-2-review.
    bookletUrl: '/files/booklets/second-bacc-unit-2-review.pdf',
  },

  // ── أولى ثانوي ────────────────────────────────────────────────────────────
  {
    slug: 'unit-1',
    grade: 'first_sec',
    unit: 1,
    n: 1,
    eyebrow: 'الوحدة الأولى',
    title: 'ما هي المعلومات؟',
    blurb: 'الوحدة كاملة، شرح وحل كتاب المدرسة.',
    youtubeId: 'pe182xHNFxg',
  },
  {
    slug: 'unit-2',
    grade: 'first_sec',
    unit: 2,
    n: 2,
    eyebrow: 'الوحدة الثانية',
    title: 'القوانين والحقوق في مجتمع المعلومات',
    blurb: 'الوحدة كاملة، شرح وحل كتاب المدرسة.',
    youtubeId: 'ROqnYtA1Mrk',
    bookletUrl: '/files/booklets/first-sec-unit-2.pdf',
  },
  {
    slug: 'unit-3',
    grade: 'first_sec',
    unit: 3,
    n: 3,
    eyebrow: 'الوحدة الثالثة',
    title: 'أمن المعلومات',
    blurb: 'الوحدة كاملة، شرح وحل كتاب المدرسة.',
    youtubeId: 'nBJ6XlyYYjo',
    bookletUrl: '/files/booklets/first-sec-unit-3.pdf',
  },
  {
    slug: 'practical-1',
    grade: 'first_sec',
    // Beside the units, not inside one; not a week number.
    n: 3.7,
    kind: 'practical',
    eyebrow: 'العملي الأول · منصة كيريو',
    title: 'مراجعة توفاس — كيريو من ١ لـ ١٧',
    blurb:
      'الـ١٧ فصل في فيديو واحد، والـ٨ أشكال للغلط في أسئلة توفاس، ومعاهم ١٠٠ سؤال في ٥ نماذج بتصحيح فوري.',
    homeworkSlug: 'first-sec-practical-1-tofas',
    platformHelpUrl: 'https://youtu.be/zjIHczoedKc',
  },
]

/**
 * The units of each grade's first term, in book order. A unit with no lesson
 * on the site yet still has a name here: the booklets page lists its answer key.
 */
export const UNITS: Record<Grade, readonly { n: number; title: string }[]> = {
  second_bacc: [
    { n: 1, title: 'تكنولوجيا المعلومات والمجتمع' },
    { n: 2, title: 'الأمن السيبراني' },
    { n: 3, title: 'تطبيقات الويب' },
    { n: 4, title: 'تصميم الويب والوسائط' },
  ],
  first_sec: [
    { n: 1, title: 'ما هي المعلومات؟' },
    { n: 2, title: 'القوانين والحقوق في مجتمع المعلومات' },
    { n: 3, title: 'أمن المعلومات' },
    { n: 6, title: 'التناظري والرقمي' },
  ],
}

const ORDINAL = ['', 'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة']

/** «الوحدة الثانية» */
export function unitLabel(n: number): string {
  return `الوحدة ${ORDINAL[n] ?? n}`
}

export function lessonsFor(grade: Grade): readonly Lesson[] {
  return LESSONS.filter((l) => l.grade === grade).sort((a, b) => a.n - b.n)
}

export function findLesson(grade: Grade, slug: string): Lesson | undefined {
  return LESSONS.find((l) => l.grade === grade && l.slug === slug)
}

/** Which grades have at least one lesson — used to build the two tabs. */
export function gradesWithLessons(): readonly Grade[] {
  return GRADES.map((g) => g.value).filter((g) => lessonsFor(g).length > 0)
}

// ── What a step looks like to the page ───────────────────────────────────────

export type StepKey =
  | 'video'
  | 'summary'
  | 'homework'
  | 'exam'
  | 'booklet'
  | 'answers'
  | 'interactive'

export type LessonStep = {
  key: StepKey
  n: number
  title: string
  /** What the student gets out of it. */
  body: string
  href?: string
  /** Shown under the title when the step exists — «٥٠ درجة», «٧ محاور». */
  meta?: string
  /**
   * `ready` links; `soon` is published but not yet made; `locked` exists and is
   * deliberately gated. They are three different messages and a student who
   * cannot tell them apart assumes the site is broken.
   */
  state: 'ready' | 'soon' | 'locked'
  /** Why it is not available — only for `soon` and `locked`. */
  note?: string
}

/**
 * Builds the four steps for a lesson, reading the real content so a count on
 * the page can never drift from the paper behind it.
 */
export function stepsFor(lesson: Lesson): LessonStep[] {
  if (lesson.kind === 'review') return reviewSteps(lesson)
  if (lesson.kind === 'practical') return practicalSteps(lesson)
  if (lesson.kind === 'codeup') return codeupSteps(lesson)

  const summary = lesson.summarySlug
    ? SUMMARIES.find((s) => s.slug === lesson.summarySlug)
    : undefined
  const homework = lesson.homeworkSlug
    ? HOMEWORK.find((h) => h.slug === lesson.homeworkSlug)
    : undefined

  return [
    {
      key: 'video',
      n: 1,
      title: 'اتفرّج على الدرس',
      body: 'الشرح كامل بالفيديو، وحل أسئلة الكتاب معاه.',
      state: 'ready',
      meta: 'فوق في الصفحة',
    },
    {
      key: 'summary',
      n: 2,
      title: 'ذاكر الملخص',
      body: 'نفس الدرس مكتوب ومرتّب — للمراجعة السريعة قبل الامتحان.',
      href: summary ? `/summary/${summary.slug}` : undefined,
      meta: summary ? `${toArabicDigits(summary.axes.length)} محاور` : undefined,
      state: summary ? 'ready' : 'soon',
      note: summary ? undefined : 'الملخص بينزل بعد المحاضرة بيوم.',
    },
    {
      key: 'homework',
      n: 3,
      title: 'حل الواجب',
      body: 'تصحيح فوري بالدرجة والإجابة النموذجية، والمقالي بيتصحّح بالمعنى.',
      href: homework ? `/homework/${homework.slug}` : undefined,
      meta: homework
        ? `${toArabicDigits(homework.mcq.length + homework.essay.length)} سؤال · ${toArabicDigits(homeworkMarks(homework))} درجة`
        : undefined,
      state: homework ? 'ready' : 'soon',
      note: homework ? undefined : 'الواجب بينزل مع الملخص.',
    },
    {
      key: 'exam',
      n: 4,
      title: 'امتحن نفسك',
      body: 'امتحان الحصة بنفس شكل الورقة — وبيتسجّل باسمك.',
      href: lesson.examSlug ? `/exam/${lesson.examSlug}` : undefined,
      meta: lesson.examSlug ? 'من ٢٠ درجة' : undefined,
      state: lesson.examSlug ? (homework ? 'locked' : 'soon') : 'soon',
      note: lesson.examSlug
        ? 'مفتوح للي خلّص الواجب — بتدخله برقم تليفونك.'
        : 'امتحان الحصة بينزل يوم المحاضرة الجاية.',
    },
    /**
     * The booklet sits LAST, after the exam, because it is not a step in the
     * sequence — it is the lesson on paper, for the student who wants to
     * revise away from a screen. Putting it earlier would interrupt a path
     * whose whole point is "watch, revise, practise, test".
     */
    {
      key: 'booklet',
      n: 5,
      title: 'نزّل الملزمة',
      body: 'المحاضرة مطبوعة PDF — للمذاكرة على الورق ومن غير نت.',
      href: lesson.bookletUrl,
      meta: lesson.bookletUrl ? 'PDF' : undefined,
      state: lesson.bookletUrl ? 'ready' : 'soon',
      note: lesson.bookletUrl ? undefined : 'الملزمة بتترفع بعد المحاضرة.',
    },
  ]
}

/**
 * A unit review: watch the review, solve the bank, check the assessment book
 * against its answer key, and the unit booklet last. The bank is up before the
 * video, so a student who finds the page early can start.
 */
function reviewSteps(lesson: Lesson): LessonStep[] {
  const bank = lesson.homeworkSlug
    ? HOMEWORK.find((h) => h.slug === lesson.homeworkSlug)
    : undefined

  return [
    {
      key: 'video',
      n: 1,
      title: 'اتفرّج على المراجعة',
      body: 'الوحدة كلها في فيديو واحد مجاني على يوتيوب — الأفكار مجمّعة ومربوطة ببعض.',
      state: lesson.youtubeId ? 'ready' : 'soon',
      meta: lesson.youtubeId ? 'فوق في الصفحة' : undefined,
      note: lesson.youtubeId ? undefined : 'فيديو المراجعة بينزل قريب على يوتيوب.',
    },
    {
      key: 'homework',
      n: 2,
      title: 'حل بنك الأسئلة',
      body: 'أفكار متقدمة وتدريب مكثف على الوحدة كلها — تصحيح فوري بالإجابة الصحيحة.',
      href: bank ? `/homework/${bank.slug}` : undefined,
      meta: bank
        ? `${toArabicDigits(bank.mcq.length + bank.essay.length)} سؤال · ${toArabicDigits(homeworkMarks(bank))} درجة`
        : undefined,
      state: bank ? 'ready' : 'soon',
      note: bank ? undefined : 'البنك بينزل مع فيديو المراجعة.',
    },
    {
      key: 'answers',
      n: 3,
      title: 'صحّح حلك في كتاب التقييمات',
      body: 'نموذج إجابة كل أسئلة كتاب تقييمات الوزارة للوحدة — PDF مجاني.',
      href: lesson.answerKeyUrl,
      meta: lesson.answerKeyUrl ? 'PDF' : undefined,
      state: lesson.answerKeyUrl ? 'ready' : 'soon',
      note: lesson.answerKeyUrl ? undefined : 'نموذج الإجابة بيترفع مع فيديو المراجعة.',
    },
    // Last, as in a lecture: the unit on paper, not a step in the sequence.
    {
      key: 'booklet',
      n: 4,
      title: 'نزّل ملزمة الوحدة',
      body: 'الوحدة كاملة مطبوعة PDF — للمذاكرة على الورق ومن غير نت.',
      href: lesson.bookletUrl,
      meta: lesson.bookletUrl ? 'PDF' : undefined,
      state: lesson.bookletUrl ? 'ready' : 'soon',
      note: lesson.bookletUrl ? undefined : 'الملزمة بتترفع مع فيديو المراجعة.',
    },
  ]
}

/**
 * A practical: watch the platform review, solve the Tofas bank, and the
 * booklet last. A function of its own rather than a generalised `reviewSteps`:
 * every line of copy differs, and there is no assessment book to check.
 */
function practicalSteps(lesson: Lesson): LessonStep[] {
  const bank = lesson.homeworkSlug
    ? HOMEWORK.find((h) => h.slug === lesson.homeworkSlug)
    : undefined

  return [
    {
      key: 'video',
      n: 1,
      title: 'اتفرّج على المراجعة',
      body:
        lesson.grade === 'first_sec'
          ? 'الفصول من ١ لـ ١٧ في فيديو واحد مجاني — والـ٨ أشكال للغلط في أسئلة توفاس.'
          : 'الـ٣٠ فصل في فيديو واحد مجاني — كل مفهوم بكوده وناتجه في الـConsole.',
      state: lesson.youtubeId ? 'ready' : 'soon',
      meta: lesson.youtubeId ? 'فوق في الصفحة' : undefined,
      note: lesson.youtubeId ? undefined : 'فيديو المراجعة بينزل قريب على يوتيوب.',
    },
    {
      key: 'homework',
      n: 2,
      title: 'حل بنك توفاس',
      body:
        lesson.grade === 'first_sec'
          ? '٥ نماذج × ٢٠ سؤال زي امتحان توفاس — توقّع الـConsole واختار البرنامج — بتصحيح فوري.'
          : '٢٥ سؤال زي امتحان توفاس — توقّع الـConsole واختار البرنامج — بتصحيح فوري.',
      href: bank ? `/homework/${bank.slug}` : undefined,
      meta: bank
        ? `${toArabicDigits(bank.mcq.length + bank.essay.length)} سؤال · ${toArabicDigits(homeworkMarks(bank))} درجة`
        : undefined,
      state: bank ? 'ready' : 'soon',
      note: bank ? undefined : 'البنك بينزل مع فيديو المراجعة.',
    },
    {
      key: 'booklet',
      n: 3,
      title: 'نزّل ملزمة المراجعة',
      body: 'الشرح بترتيب الفيديو، والبنك، ونموذج الإجابة — PDF مجاني.',
      href: lesson.bookletUrl,
      meta: lesson.bookletUrl ? 'PDF' : undefined,
      state: lesson.bookletUrl ? 'ready' : 'soon',
      note: lesson.bookletUrl ? undefined : 'الملزمة بتترفع مع فيديو المراجعة.',
    },
  ]
}

/**
 * A lecture on Code Up: the lecture itself, its homework and class exam live
 * on the platform. What the site adds for free is the interactive page and the
 * unit booklet.
 */
function codeupSteps(lesson: Lesson): LessonStep[] {
  return [
    {
      key: 'video',
      n: 1,
      title: 'اتفرّج على المحاضرة على كود أب',
      body: 'الشرح كامل، وحل أسئلة الكتاب، وحل الواجب — على منصة كود أب للمشتركين.',
      href: site.platform.url,
      meta: 'كود أب',
      state: 'ready',
    },
    {
      key: 'interactive',
      n: 2,
      title: 'جرّب الدرس تفاعلي',
      body: 'الدرس كله مشاهد متحركة وألعاب صغيرة، وأسئلة الكتاب بتصحيح فوري — مجانًا لأي طالب.',
      href: lesson.interactiveUrl,
      meta: lesson.interactiveUrl ? 'مجانًا' : undefined,
      state: lesson.interactiveUrl ? 'ready' : 'soon',
      note: lesson.interactiveUrl ? undefined : 'الصفحة التفاعلية بتنزل بعد المحاضرة.',
    },
    {
      key: 'homework',
      n: 3,
      title: 'حل الواجب وامتحان الحصة',
      body: 'على كود أب: امتحان الحصة بيفتح المحاضرة اللي بعدها، والمقالي بيتصحّح يدوي.',
      href: site.platform.url,
      meta: 'كود أب',
      state: 'ready',
    },
    {
      key: 'booklet',
      n: 4,
      title: 'نزّل ملزمة الوحدة',
      body: 'شرح الوحدة الثانية كامل مطبوع PDF — مجانًا لأي طالب.',
      href: lesson.bookletUrl,
      meta: lesson.bookletUrl ? 'PDF' : undefined,
      state: lesson.bookletUrl ? 'ready' : 'soon',
      note: lesson.bookletUrl ? undefined : 'الملزمة بتترفع قريب.',
    },
  ]
}
