'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function WatchCodeForm({ slug }: { slug: string }) {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      const res = await fetch('/api/watch/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, code }),
      })
      const r = (await res.json()) as { ok: boolean; message?: string }
      if (r.ok) return router.refresh()
      setError(r.message ?? 'حصلت مشكلة، جرّب تاني.')
    } catch {
      setError('النت فيه مشكلة، جرّب تاني.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-6">
      <label htmlFor="watch-code" className="block text-body font-bold text-ink">
        اكتب الكود بتاعك عشان تشوف الشرح
      </label>
      <p className="mt-1 text-sm text-ink-muted">
        كل كود لطالب واحد، وبيشتغل على أول جهاز يتكتب عليه.
      </p>
      <input
        id="watch-code"
        dir="ltr"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="XXXX-XXXX"
        className="mt-4 w-full rounded-xl border border-navy-line bg-navy-deep px-4 py-3 text-center font-mono text-lg tracking-widest text-ink outline-none focus:border-gold"
      />
      {error && <p className="mt-3 text-sm font-bold text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={busy || code.trim().length < 6}
        className="mt-4 w-full rounded-xl bg-gold px-4 py-3 font-extrabold text-navy-deep disabled:opacity-50"
      >
        {busy ? 'لحظة...' : 'ادخل'}
      </button>
    </form>
  )
}
