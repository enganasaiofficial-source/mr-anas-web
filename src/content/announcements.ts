/**
 * Notices — an exam window, a change in where lessons are published.
 *
 * A time-boxed one carries its own end time and stops rendering after it, so
 * it can never outlive the thing it announces just because nobody remembered
 * to delete it. The pages are static, so that check runs in the browser
 * (`Notice`), not at build time. Without `endsAt` a notice stays until it is
 * removed from this file.
 *
 * Times are Cairo time with an explicit offset: Egypt is on summer time
 * (UTC+3) until the last Thursday of October.
 */

export type Announcement = {
  /** Short line for the bar across the top of every page. */
  short: string
  /** The full notice, for the pages it belongs to. */
  title: string
  body: string
  /** Where the bar (and the card's button, if any) sends the student. */
  href: string
  /** Button on the card. Absent: the card is text only. */
  cta?: string
  /** ISO with offset. After this the notice disappears everywhere. */
  endsAt?: string
}

export const SECOND_BACC_COMPREHENSIVE_EXAM: Announcement = {
  short: 'إعادة الامتحان الشامل للوحدة الثانية للي لسه ما امتحنش: بيفتح الجمعة ١٣ نوفمبر ٨ مساءً، وآخر بداية السبت ١٤ نوفمبر ٤ العصر · ادخل من هنا',
  title: 'إعادة الامتحان الشامل للوحدة الثانية',
  body: 'للي لسه ما امتحنش. ساعتين من لحظة ما تبدأ، و٤٥ سؤال. بيفتح الجمعة ١٣ نوفمبر الساعة ٨ مساءً، وآخر ميعاد تبدأ فيه السبت ١٤ نوفمبر الساعة ٤ العصر عشان تاخد الساعتين كاملين قبل القفل الساعة ٦. ادخل باسمك الثلاثي ورقم موبايلك، ولو النت قطع ارجع بنفس الاسم والرقم هتلاقي امتحانك. حل أسئلة الورشة قبله.',
  href: '/exam/unit-2',
  cta: 'ادخل صفحة الامتحان',
  // The bar goes when no one can start any more (UNIT_EXAM.lastStartAt).
  // Students already inside keep their two hours on the exam page itself.
  endsAt: '2026-11-14T16:00:00+02:00',
}

/**
 * From October 2026 second-bacc lectures go up on Code Up only. The site keeps
 * the unit reviews and the practical (العملي) for that grade, and the lectures
 * already up stay up.
 */
export const SECOND_BACC_MOVED_TO_CODE_UP: Announcement = {
  short: 'خبر مهم لتانية بكالوريا: المحاضرات الجاية هتنزل على منصة كود أب، والموقع للمراجعات والعملي بس',
  title: 'خبر مهم لطلاب تانية بكالوريا',
  body: 'للأسف، مفيش دروس جديدة هتنزل على الموقع لتانية بكالوريا غير المراجعات والعملي. المحاضرات من هنا ورايح هتنزل على منصة كود أب (Code Up).',
  href: '/platform',
  cta: 'اعرف إزاي تشترك في منصة كود أب',
}

/** Unit-1 results are downloaded from the site, not sent on WhatsApp (owner, 2026-10-18). */
export const SECOND_BACC_UNIT_1_RESULTS: Announcement = {
  short: 'نتيجة الامتحان الشامل للوحدة الأولى والثانية نزلت: اكتب الرقم اللي امتحنت بيه ونزّل تقريرك · ادخل من هنا',
  title: 'نتيجة الامتحان الشامل للوحدة الأولى والثانية',
  body: 'التقرير فيه تصحيح كل سؤال وسببه، والدروس اللي محتاجة مراجعة، وخطة مذاكرة لمدة ٧ أيام.',
  href: '/results',
  cta: 'اعرف نتيجتك',
  endsAt: '2026-11-15T23:59:00+02:00',
}

/**
 * The November + December offer (mr-anas-hq BIZ-49): a separate Code Up course
 * at 300 EGP, open to anyone, with the term book free. The price is shown on
 * purpose — the owner chose to publish this one (2026-11-23), an exception to
 * BIZ-12. It goes when December does.
 */
export const SECOND_BACC_NOV_DEC_OFFER: Announcement = {
  short: 'عرض تانية بكالوريا: شهري نوفمبر وديسمبر بـ ٣٠٠ جنيه بس، ومعاهم كتاب الترم الأول مجانًا · اعرف إزاي تشترك',
  title: 'عرض نوفمبر وديسمبر: ٣٠٠ جنيه، والكتاب مجانًا',
  body: 'شهرين كاملين على منصة كود أب بـ ٣٠٠ جنيه بدل ٣٦٠، ومعاهم كتاب الترم الأول (الوحدتين التالتة والرابعة: الشرح والتدريبات والإجابات) مجانًا. العرض مفتوح لأي طالب، سواء مشترك قبل كده أو لأ، وكمان لو فاتك شهر وعايز تلحق.',
  href: '/platform',
  cta: 'اعرف إزاي تشترك',
  endsAt: '2026-12-31T23:59:00+02:00',
}

/** Top bar, in order. Expired ones hide themselves. */
export const SITE_NOTICES: readonly Announcement[] = [
  SECOND_BACC_NOV_DEC_OFFER,
  SECOND_BACC_UNIT_1_RESULTS,
  SECOND_BACC_MOVED_TO_CODE_UP,
  SECOND_BACC_COMPREHENSIVE_EXAM,
]
