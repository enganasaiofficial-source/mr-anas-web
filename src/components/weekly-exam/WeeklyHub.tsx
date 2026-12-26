'use client'

import { useCallback, useEffect, useState } from 'react'
import { toArabicDigits } from '@/lib/arabic'
import { nameError } from '@/lib/name'
import { importSealKey, openSealed, savePdf } from '@/lib/sealed-file'
import { ExamRoom } from '@/components/unit-exam/ExamRoom'
import { Dua } from '@/components/unit-exam/Dua'
import type { AnswerValue, PublicUnitExam } from '@/components/unit-exam/types'

/**
 * The weekly exams for one student: who they are (once), every exam with its
 * state and mark, the discount balance («رصيدي»), the exam room, and the result.
 *
 * The name and number are kept on the device so a returning student lands on
 * their list straight away. Each exam's pass is kept separately, so a page that
 * crashed mid-exam reopens on the same attempt.
 */
const ar = (n: number | string) => toArabicDigits(n)
const ID_KEY = 'weekly-exam:student'
const passKey = (slug: string) => `weekly-exam:pass:${slug}`

type StudentType = 'online' | 'center' | 'exam_only'
type Version = 'easy' | 'hard'
type Role = 'exam' | 'training'
type Identity = { name: string; phone: string; type: StudentType; consent: boolean }

type Result = {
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
  version: Version
  role: Role
}

type Report = { token: string; key: string; name: string }

type VersionRow = {
  slug: string
  version: Version
  role: Role
  state: 'before' | 'locked' | 'available' | 'training' | 'training_locked' | 'in_progress' | 'done' | 'closed'
  receipt: string | null
  result: Result | null
  report: Report | null
}
type Week = { n: number; title: string; scope: string; opensAt: string; versions: VersionRow[] }

type Me = { weeks: Week[]; discount: { percent: number; exams: number; cap: number; perExam: number } }

type Room = {
  slug: string
  title: string
  token: string
  attempt: { id: string; name: string; phone: string; endsAt: number }
  serverNow: number
  paper: PublicUnitExam
  answers: { id: string; value: AnswerValue | null; rev: number; flagged: boolean }[]
}

type Done = { title: string; receipt: string | null; result: Result | null }

const NAME_HINT = {
  empty: 'اكتب اسمك',
  not_arabic: 'اكتب اسمك بالحروف العربي',
  not_triple: 'اكتب اسمك الثلاثي: اسمك واسم والدك واسم جدك',
} as const

const VERSION: Record<Version, { name: string; blurb: string; note: string }> = {
  easy: {
    name: 'النسخة السهلة',
    blurb: 'أسئلة من الوزارة وأفكار بسيطة. مناسبة لو لسه بتتعوّد على الامتحانات.',
    note: 'من غير خصم',
  },
  hard: {
    name: 'النسخة الصعبة',
    blurb: 'مواقف وتفكير، بنفس مستوى امتحانات الجمعة اللي فاتت. للي اتدرّب وعايز يتحدّى نفسه.',
    note: 'خصم ٥٪ لو جبت ٩٠٪ أو أكتر',
  },
}

const OPENS = new Intl.DateTimeFormat('ar-EG', {
  weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo',
})

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return (await res.json()) as T
}

export function WeeklyHub() {
  const [id, setId] = useState<Identity | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [room, setRoom] = useState<Room | null>(null)
  const [done, setDone] = useState<Done | null>(null)
  const [checking, setChecking] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadMe = useCallback(async (who: Identity) => {
    const r = await post<({ ok: true } & Me) | { ok: false; message: string }>('/api/weekly-exam/me', { name: who.name, phone: who.phone })
    if (!r.ok) {
      setError(r.message)
      return false
    }
    setMe(r)
    return true
  }, [])

  // A returning student: straight to the list.
  useEffect(() => {
    let saved: Identity | null = null
    try {
      saved = JSON.parse(localStorage.getItem(ID_KEY) ?? 'null')
    } catch {
      /* no storage */
    }
    if (!saved) return setChecking(false)
    setId(saved)
    loadMe(saved).catch(() => undefined).finally(() => setChecking(false))
  }, [loadMe])

  async function enter(slug: string) {
    if (!id || busy) return
    setError(null)
    setBusy(slug)
    try {
      let token: string | null = null
      try {
        token = localStorage.getItem(passKey(slug))
      } catch {
        /* use the form data */
      }
      type Start =
        | ({ ok: true; done: false } & Omit<Room, 'slug' | 'title'>)
        | { ok: true; done: true; token: string; attempt: { receipt: string | null }; result: Result | null }
        | { ok: false; reason: string; message: string }
      let r = token ? await post<Start>('/api/weekly-exam/start', { slug, token }) : null
      if (!r || !r.ok) {
        r = await post<Start>('/api/weekly-exam/start', {
          slug, name: id.name, phone: id.phone, type: id.type, consent: id.consent, accepted: true,
        })
      }
      if (!r.ok) return setError(r.message)
      try {
        localStorage.setItem(passKey(slug), r.token)
      } catch {
        /* resume will need the form */
      }
      const week = me?.weeks.find((w) => w.versions.some((v) => v.slug === slug))
      const version = week?.versions.find((v) => v.slug === slug)?.version
      const title = week ? `${week.title}${week.versions.length > 1 && version ? ` · ${VERSION[version].name}` : ''}` : ''
      if (r.done) return setDone({ title, receipt: r.attempt.receipt, result: r.result })
      setRoom({ ...r, slug, title })
    } catch {
      setError('مش قادرين نوصل للموقع دلوقتي. اتأكد إن النت شغّال وجرّب تاني.')
    } finally {
      setBusy(null)
    }
  }

  function signOut() {
    try {
      localStorage.removeItem(ID_KEY)
    } catch {
      /* nothing kept */
    }
    setId(null)
    setMe(null)
    setError(null)
  }

  if (room) {
    return (
      <div className="surface-light fixed inset-0 z-[60] overflow-y-auto bg-paper-soft text-ink">
        <ExamRoom
          exam={room.paper}
          student={{ name: room.attempt.name, phone: room.attempt.phone }}
          endsAt={room.attempt.endsAt}
          serverNow={room.serverNow}
          storageKey={`weekly-exam:answers:${room.attempt.id}`}
          token={room.token}
          initial={room.answers}
          submitUrl="/api/weekly-exam/submit"
          onHandedIn={(data) => {
            setDone({ title: room.title, receipt: (data.receipt as string) ?? null, result: (data.result as Result) ?? null })
            setRoom(null)
            window.scrollTo(0, 0)
          }}
        />
      </div>
    )
  }

  if (done) {
    return (
      <ResultCard
        done={done}
        onBack={() => {
          setDone(null)
          if (id) void loadMe(id)
        }}
      />
    )
  }

  if (checking) return <p className="py-6 text-center font-bold text-ink-muted">لحظة…</p>

  if (!id || !me) {
    return (
      <IdentityForm
        initial={id}
        error={error}
        onSubmit={async (who) => {
          setError(null)
          const ok = await loadMe(who)
          if (ok) {
            setId(who)
            try {
              localStorage.setItem(ID_KEY, JSON.stringify(who))
            } catch {
              /* asked again next time */
            }
          }
        }}
      />
    )
  }

  const d = me.discount
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="font-extrabold text-ink">أهلًا {id.name.split(' ')[0]} 👋</p>
        <button type="button" onClick={signOut} className="text-sm font-bold text-ink-muted underline">مش أنا</button>
      </div>

      {/* ── رصيدي ─────────────────────────────────────────────────────── */}
      <section aria-labelledby="balance" className="rounded border border-gold/50 bg-gold/[0.07] p-5">
        <h2 id="balance" className="font-extrabold text-ink">رصيدي من الخصم</h2>
        <p className="mt-2 text-4xl font-extrabold text-gold">{ar(d.percent)}٪</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          {d.exams
            ? `من ${ar(d.exams)} ${d.exams === 1 ? 'امتحان' : 'امتحانات'} جبت فيهم ٩٠٪ أو أكتر.`
            : 'لسه مفيش. كل نسخة صعبة تجيب فيها ٩٠٪ أو أكتر بتزوّد رصيدك ٥٪.'}{' '}
          الحد الأقصى {ar(d.cap)}٪، وبيتصرف مرة واحدة على أي باقة: كلّم الفريق على الواتساب وقولهم رقمك.
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded bg-navy-line">
          <div className="h-full bg-gold" style={{ width: `${(d.percent / d.cap) * 100}%` }} />
        </div>
      </section>

      {error && <p role="alert" className="rounded bg-red-500/10 px-4 py-3 text-sm font-bold text-red-700">{error}</p>}

      {/* ── الامتحانات: أحدث أسبوع فوق ──────────────────────────────────── */}
      <ol className="space-y-4">
        {[...me.weeks].reverse().map((w) => (
          <li key={w.n}>
            <WeekCard week={w} busy={busy} onEnter={(slug) => void enter(slug)} />
          </li>
        ))}
      </ol>
    </div>
  )
}

/** One week: the choice between its versions, then the exam and its training. */
function WeekCard({ week, busy, onEnter }: { week: Week; busy: string | null; onEnter: (slug: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null)
  const two = week.versions.length > 1
  const choosing = two && !week.versions.some((v) => ['in_progress', 'done', 'training', 'training_locked'].includes(v.state))
  const before = week.versions.every((v) => v.state === 'before')
  const pick = week.versions.find((v) => v.slug === picked)

  return (
    <article className="rounded-lg border border-navy-line bg-surface-card p-5">
      <h3 className="font-extrabold text-ink">{week.title}</h3>
      <p className="mt-1 text-sm text-ink-muted">{week.scope}</p>
      {before && <p className="mt-3 text-sm font-bold text-gold">بيفتح {OPENS.format(new Date(week.opensAt))} بتوقيت القاهرة</p>}
      {choosing && !before && week.versions.some((v) => v.state === 'available') && (
        <p className="mt-4 text-sm font-extrabold text-ink">اختار النسخة اللي هتمتحنها. التانية هتفتح لك تدريب بعد ما تسلّم.</p>
      )}

      <div className={two ? 'mt-3 grid gap-3 sm:grid-cols-2' : 'mt-3'}>
        {week.versions.map((v) => (
          <section key={v.slug} aria-label={two ? VERSION[v.version].name : week.title}
            className={two ? `flex flex-col rounded border p-4 ${v.slug === picked ? 'border-gold bg-gold/10' : 'border-navy-line bg-navy-soft/40'}` : ''}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {two && <h4 className="font-extrabold text-ink">{VERSION[v.version].name}</h4>}
              <StateBadge state={v.state} />
            </div>
            {two && v.state !== 'done' && (
              <>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{VERSION[v.version].blurb}</p>
                <p className="mt-2 text-xs font-extrabold text-gold">
                  {v.role === 'training' ? 'تدريب: بيتصحح الاختيار والمصطلح بس، ومن غير خصم' : VERSION[v.version].note}
                </p>
              </>
            )}
            {v.state === 'locked' && (
              <p className="mt-3 text-sm text-ink-muted">بتفتح لك بعد ما تخلّص امتحان الأسبوع اللي قبله.</p>
            )}
            {v.state === 'training_locked' && (
              <p className="mt-3 text-sm text-ink-muted">بتفتح لك تدريب بعد ما تسلّم امتحانك.</p>
            )}
            {(v.state === 'available' || v.state === 'training' || v.state === 'in_progress') && (
              <div className="mt-auto pt-4">
                <button type="button" disabled={busy !== null}
                  onClick={() => (two && v.state === 'available' ? setPicked(v.slug) : onEnter(v.slug))}
                  className="w-full rounded bg-gold-brand py-3 font-extrabold text-navy-deep disabled:opacity-60">
                  {busy === v.slug ? 'لحظة…'
                    : v.state === 'in_progress' ? (v.role === 'training' ? 'كمّل التدريب' : 'كمّل امتحانك')
                    : v.state === 'training' ? 'ابدأ التدريب · الساعة هتبدأ'
                    : two ? `اختار ${VERSION[v.version].name}`
                    : 'ابدأ · الساعة هتبدأ دلوقتي'}
                </button>
              </div>
            )}
            {v.state === 'done' && v.result && <Marks r={v.result} compact two={two} />}
            {v.report && <ReportButton slug={v.slug} report={v.report} />}
            {v.state === 'done' && !v.result && (
              <p className="mt-3 text-sm text-ink-muted">اتسلّم. النتيجة هتظهر هنا قريب.</p>
            )}
          </section>
        ))}
      </div>

      {choosing && pick && (
        <div role="group" aria-label="تأكيد الاختيار" className="mt-4 rounded border border-gold bg-gold/10 p-4">
          <p className="font-extrabold text-ink">هتمتحن {VERSION[pick.version].name}؟</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
            الاختيار نهائي، والساعة هتبدأ أول ما تأكد. {pick.version === 'easy'
              ? 'النسخة الصعبة هتفتح لك بعدها تدريب بس، يعني مش هتاخد عليها خصم الأسبوع ده.'
              : 'النسخة السهلة هتفتح لك بعدها تدريب.'}
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy !== null} onClick={() => onEnter(pick.slug)}
              className="flex-1 rounded bg-gold-brand py-3 font-extrabold text-navy-deep disabled:opacity-60">
              {busy === pick.slug ? 'لحظة…' : 'أيوه، ابدأ'}
            </button>
            <button type="button" disabled={busy !== null} onClick={() => setPicked(null)}
              className="rounded border border-navy-line px-5 font-extrabold text-ink">ارجع</button>
          </div>
        </div>
      )}
    </article>
  )
}

/** `.sealed`, not `.bin`: Internet Download Manager hijacks every .bin fetch and the page gets an empty 204. */
function ReportButton({ slug, report }: { slug: string; report: Report }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')

  async function download() {
    setState('busy')
    try {
      savePdf(await openSealed(await importSealKey(report.key), slug, `${report.token}.sealed`), report.name)
      setState('idle')
    } catch {
      setState('failed')
    }
  }

  return (
    <div className="mt-4">
      <button type="button" disabled={state === 'busy'} onClick={() => void download()}
        className="w-full rounded bg-gold-brand py-3 font-extrabold text-navy-deep disabled:opacity-60">
        {state === 'busy' ? 'بينزل…' : '📄 نزّل تقريرك (PDF)'}
      </button>
      <p className="mt-2 text-xs text-ink-muted">ورقتك بإجاباتك والإجابات الصح وشرحها، وملاحظات المقالي، وتراجع إيه.</p>
      {state === 'failed' && <p role="alert" className="mt-2 text-sm font-bold text-red-700">التقرير منزلش. جرّب تاني.</p>}
    </div>
  )
}

function StateBadge({ state }: { state: VersionRow['state'] }) {
  const map: Record<VersionRow['state'], [string, string]> = {
    before: ['لسه', 'border-navy-line text-ink-muted'],
    locked: ['🔒 مقفول', 'border-navy-line text-ink-muted'],
    available: ['مفتوح', 'border-gold text-gold'],
    training: ['تدريب مفتوح', 'border-gold text-gold'],
    training_locked: ['🔒 تدريب', 'border-navy-line text-ink-muted'],
    in_progress: ['شغال', 'border-amber-600 text-amber-800'],
    done: ['✓ خلص', 'border-emerald-600 text-emerald-800'],
    closed: ['اتقفل', 'border-navy-line text-ink-faint'],
  }
  const [label, tone] = map[state]
  return <span className={`rounded border px-2.5 py-1 text-xs font-extrabold ${tone}`}>{label}</span>
}

function Marks({ r, compact, two }: { r: Result; compact?: boolean; two?: boolean }) {
  const training = r.role === 'training'
  return (
    <div className={compact ? 'mt-4 space-y-3' : 'mt-6 space-y-4 text-start'}>
      {two && <p className="text-sm font-extrabold text-ink-muted">{training ? 'ده كان تدريب' : 'ده كان امتحانك'}</p>}
      <div className={`grid gap-2 text-center ${training ? 'grid-cols-1' : 'grid-cols-3'}`}>
        <Box label="اختيار ومصطلح" value={`${ar(r.autoScore)} / ${ar(r.autoMax)}`} />
        {!training && <Box label="المقالي" value={r.essayScore === null ? 'بيتصحح' : `${ar(r.essayScore)} / ${ar(r.essayMax)}`} />}
        {!training && <Box label="الإجمالي" value={r.total === null ? '—' : `${ar(r.total)} / ${ar(r.maxScore)}`} gold={r.qualifies} />}
      </div>
      {r.pendingTerms > 0 && r.total === null && (
        <p className="text-xs text-ink-muted">
          {training
            ? `${ar(r.pendingTerms)} من إجابات المصطلح مش مطابقة للصيغ المحفوظة. راجعها بنفسك من الملخص.`
            : `${ar(r.pendingTerms)} من إجابات المصطلح مكتوبة بصيغة مختلفة، وبتتراجع بإيد ومتحسبتش غلط.`}
        </p>
      )}
      {r.qualifies && <p className="text-sm font-extrabold text-gold">🎉 جبت ٩٠٪ أو أكتر: اتضاف لرصيدك ٥٪ خصم.</p>}
      {r.wrong.length > 0 ? (
        <div>
          <p className="text-sm font-extrabold text-ink">راجع الدروس دي (عدد الأسئلة اللي غلطت فيها):</p>
          <ul className="mt-2 space-y-1.5">
            {r.wrong.map((w) => (
              <li key={w.lesson} className="flex items-center justify-between gap-3 rounded bg-navy-soft/60 px-3 py-2 text-sm">
                <span className="text-ink">الدرس {ar(w.lesson)} · {w.name}</span>
                <span className="font-extrabold text-red-700">{ar(w.count)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm font-extrabold text-emerald-800">مفيش ولا غلطة في الاختيار والمصطلح 👏</p>
      )}
    </div>
  )
}

function Box({ label, value, gold }: { label: string; value: string; gold?: boolean }) {
  return (
    <div className={`rounded border p-3 ${gold ? 'border-gold bg-gold/10' : 'border-navy-line'}`}>
      <p className="text-xs font-bold text-ink-muted">{label}</p>
      <p className="mt-1 text-lg font-extrabold text-ink">{value}</p>
    </div>
  )
}

function ResultCard({ done, onBack }: { done: Done; onBack: () => void }) {
  return (
    <div className="text-center">
      <p className="text-4xl">✅</p>
      <h2 className="mt-3 text-title font-extrabold text-ink">{done.result?.role === 'training' ? 'خلّصت التدريب' : 'اتسلّم امتحانك'}</h2>
      <p className="mt-1 text-body text-ink-muted">{done.title}</p>
      {done.result ? (
        <Marks r={done.result} />
      ) : (
        <p className="mt-4 text-body text-ink-muted">النتيجة هتظهر في صفحة «رصيدي» قريب.</p>
      )}
      {done.result?.role !== 'training' && <p className="mt-4 text-xs text-ink-muted">
        المقالي بيتصحح بعدين، ودرجته والإجمالي بيظهروا في صفحة الامتحان، ومعاهم تقرير PDF فيه الإجابات الصح وشرحها.
      </p>}
      {done.receipt && (
        <div className="mx-auto mt-6 max-w-xs rounded border border-gold/50 bg-gold/10 p-4">
          <p className="text-sm font-bold text-ink-muted">كود الإيصال · صوّره واحتفظ بيه</p>
          <p dir="ltr" className="mt-1 text-2xl font-extrabold tracking-[0.3em] text-gold">{done.receipt}</p>
        </div>
      )}
      <button type="button" onClick={onBack} className="mt-8 w-full rounded bg-gold-brand py-3 font-extrabold text-navy-deep">
        ارجع لامتحاناتي ورصيدي
      </button>
    </div>
  )
}

function IdentityForm({ initial, error, onSubmit }: {
  initial: Identity | null; error: string | null; onSubmit: (who: Identity) => Promise<void>
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [phone, setPhone] = useState(initial?.phone ?? '')
  const [type, setType] = useState<StudentType | ''>(initial?.type ?? '')
  const [consent, setConsent] = useState(initial?.consent ?? false)
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [local, setLocal] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setLocal(null)
    const problem = nameError(name)
    if (problem) return setLocal(NAME_HINT[problem])
    if (!phone.trim()) return setLocal('اكتب رقم الموبايل')
    if (!type) return setLocal('اختار: طالب أونلاين، ولا طالب سنتر، ولا جاي تمتحن بس؟')
    if (!accepted) return setLocal('علّم على «قريت القواعد وموافق» الأول')
    setBusy(true)
    try {
      await onSubmit({ name, phone, type, consent })
    } catch {
      setLocal('مش قادرين نوصل للموقع دلوقتي. اتأكد إن النت شغّال وجرّب تاني.')
    } finally {
      setBusy(false)
    }
  }

  const shown = local ?? error
  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div>
        <label htmlFor="we-name" className="mb-2 block text-sm font-bold text-ink">الاسم الثلاثي بالعربي</label>
        <input id="we-name" className="w-full rounded border border-navy-line bg-surface-card px-4 py-3 text-lg text-ink"
          autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: أحمد محمد علي" />
      </div>
      <div>
        <label htmlFor="we-phone" className="mb-2 block text-sm font-bold text-ink">رقم الموبايل أو الواتساب</label>
        <input id="we-phone" dir="ltr" inputMode="tel" className="w-full rounded border border-navy-line bg-surface-card px-4 py-3 text-lg text-ink"
          autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxxxxxxxx" />
        <p className="mt-1.5 text-xs text-ink-muted">ادخل كل أسبوع بنفس الاسم والرقم: عليهم بتتحسب درجاتك ورصيد الخصم بتاعك.</p>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-ink">إنت…</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {([
            ['online', 'طالب أونلاين عندنا'],
            ['center', 'طالب سنتر (حلوان أو المعادي)'],
            ['exam_only', 'جاي أمتحن بس'],
          ] as const).map(([v, label]) => (
            <label key={v} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded border px-4 ${type === v ? 'border-gold bg-gold/15' : 'border-navy-line'}`}>
              <input type="radio" name="we-type" className="h-4 w-4 accent-[#8D6A14]" checked={type === v} onChange={() => setType(v)} />
              <span className="font-bold text-ink">{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {type === 'exam_only' && (
        <label className="flex items-start gap-3 rounded border border-navy-line p-4">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-[#8D6A14]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span className="text-sm leading-relaxed text-ink-muted">موافق إنكم تتواصلوا معايا على الرقم ده بخصوص النتيجة والخصم.</span>
        </label>
      )}
      <label className="flex items-start gap-3 rounded border border-navy-line p-4">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[#8D6A14]" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
        <span className="text-sm font-bold leading-relaxed text-ink">قريت القواعد وتنبيه الذكاء الاصطناعي، وموافق.</span>
      </label>
      <Dua />
      {shown && <p role="alert" className="rounded bg-red-500/10 px-4 py-3 text-sm font-bold text-red-700">{shown}</p>}
      <button type="submit" disabled={busy} className="w-full rounded bg-gold-brand py-4 text-lg font-extrabold text-navy-deep disabled:opacity-60">
        {busy ? 'لحظة…' : 'ادخل على امتحاناتي'}
      </button>
    </form>
  )
}
