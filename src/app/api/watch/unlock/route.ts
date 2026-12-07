import { cookies } from 'next/headers'
import { DEVICE_COOKIE, SLUG, getWatchPage, newDeviceId, normalizeCode, unlock } from '@/lib/watch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MESSAGES = {
  bad: 'اكتب الكود زي ما وصلك بالظبط.',
  wrong: 'الكود ده مش صح. راجعه حرف حرف.',
  taken: 'الكود ده اتفعّل قبل كده على جهاز تاني. كل كود لطالب واحد على جهاز واحد. لو غيّرت موبايلك كلّمنا.',
  gone: 'الصفحة دي مش متاحة دلوقتي.',
  error: 'حصلت مشكلة، جرّب تاني بعد دقيقة.',
} as const

const reply = (ok: boolean, reason?: keyof typeof MESSAGES, status = 200) =>
  Response.json(ok ? { ok } : { ok, message: MESSAGES[reason!] }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })

export async function POST(req: Request) {
  let body: { slug?: unknown; code?: unknown }
  try {
    body = await req.json()
  } catch {
    return reply(false, 'bad', 400)
  }

  const slug = typeof body.slug === 'string' && SLUG.test(body.slug) ? body.slug : null
  const code = normalizeCode(body.code)
  if (!slug) return reply(false, 'gone', 404)
  if (!code) return reply(false, 'bad', 400)

  try {
    if (!(await getWatchPage(slug))) return reply(false, 'gone', 404)

    const jar = await cookies()
    let deviceId = jar.get(DEVICE_COOKIE)?.value
    if (!deviceId || deviceId.length > 64) {
      deviceId = newDeviceId()
      jar.set(DEVICE_COOKIE, deviceId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 400,
      })
    }

    const result = await unlock(slug, code, deviceId)
    return result === 'ok' ? reply(true) : reply(false, result, 403)
  } catch {
    return reply(false, 'error', 500)
  }
}
