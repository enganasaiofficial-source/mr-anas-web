import 'server-only'
import { createHash, createHmac, randomBytes } from 'node:crypto'
import { deriveSecret } from '@/lib/session-crypto'
import { getSupabaseAdmin, resolveConfig } from '@/lib/supabase'

/**
 * Lecture pages behind one-student codes (migration 017).
 *
 * The device is a random id in an httpOnly cookie (`watch_dev`). The first
 * device that enters a code claims it; the same code elsewhere is refused.
 * Only an HMAC of the device id is stored.
 */
export const DEVICE_COOKIE = 'watch_dev'
export const SLUG = /^[a-z0-9-]{4,64}$/

export type WatchPart = { title: string; drive_file_id: string }

export type WatchPage = {
  slug: string
  eyebrow: string
  title: string
  drive_file_id: string
  expires_at: string | null
  /** No code needed: the link is enough (migration 018). */
  open: boolean
  /** The lecture's videos in order; null when it is the single drive_file_id. */
  parts: WatchPart[] | null
}

function secret() {
  return deriveSecret(process.env.DASHBOARD_SESSION_SECRET, resolveConfig().key)
}

/** Upper-case, Latin letters and digits only: «ab12-cd 34» → «AB12CD34». */
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return code.length >= 6 && code.length <= 32 ? code : null
}

export const codeHash = (code: string) => createHash('sha256').update(code).digest('hex')

export function deviceHash(deviceId: string) {
  return createHmac('sha256', secret()).update(`watch-dev:${deviceId}`).digest('hex')
}

export const newDeviceId = () => randomBytes(18).toString('base64url')

export async function getWatchPage(slug: string): Promise<WatchPage | null> {
  if (!SLUG.test(slug)) return null
  const { data, error } = await getSupabaseAdmin()
    .from('watch_pages')
    .select('*') // not a column list: the page must also work before migration 018 is run
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  if (data.expires_at && new Date(data.expires_at) < new Date()) return null
  return { ...data, open: data.open ?? false, parts: data.parts ?? null }
}

/** Has this device already claimed a code for this page? */
export async function deviceHasAccess(slug: string, deviceId: string | undefined): Promise<boolean> {
  if (!deviceId) return false
  const { data, error } = await getSupabaseAdmin()
    .from('watch_codes')
    .select('code_hash')
    .eq('page', slug)
    .eq('device_hash', deviceHash(deviceId))
    .limit(1)
  if (error) throw error
  return (data?.length ?? 0) > 0
}

export type UnlockResult = 'ok' | 'wrong' | 'taken'

/** Claim the code for this device, or confirm it is already this device's. */
export async function unlock(slug: string, code: string, deviceId: string): Promise<UnlockResult> {
  const db = getSupabaseAdmin()
  const hash = codeHash(code)
  const dev = deviceHash(deviceId)

  const { data: row, error } = await db
    .from('watch_codes')
    .select('device_hash')
    .eq('code_hash', hash)
    .eq('page', slug)
    .maybeSingle()
  if (error) throw error
  if (!row) return 'wrong'
  if (row.device_hash === dev) return 'ok'
  if (row.device_hash) return 'taken'

  // Conditional update: two devices racing for the same fresh code — one wins.
  const { data: claimed, error: claimError } = await db
    .from('watch_codes')
    .update({ device_hash: dev, claimed_at: new Date().toISOString() })
    .eq('code_hash', hash)
    .is('device_hash', null)
    .select('code_hash')
  if (claimError) throw claimError
  return (claimed?.length ?? 0) > 0 ? 'ok' : 'taken'
}
