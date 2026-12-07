import 'server-only'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { getSupabaseAdmin } from '@/lib/supabase'
import type { WeeklyKey } from '@/lib/weekly-exam-grade'

/**
 * The weekly exam's own tables (migration 015): the key, the results, and the
 * discount being spent. Attempts and answers stay in the unit-exam store.
 *
 * Local: with `UNIT_EXAM_STORE=file` this reads `.private/<slug>.key.json` and
 * writes `.private/weekly-exam-dev-store.json`, like the unit-exam store.
 */
export type WeeklyResult = {
  attempt_id: string
  exam_slug: string
  phone: string
  auto_score: number
  auto_max: number
  pending_terms: string[]
  wrong_by_lesson: Record<string, number>
  essay_score: number | null
  term_review_score: number | null
  max_score: number
  total: number | null
  qualifies: boolean
  marked_at: string
  finalized_at: string | null
}

export type Redemption = {
  id: number
  phone: string
  percent: number
  exam_slugs: string[]
  note: string | null
  by_user: string
  at: string
}

export interface WeeklyExamStore {
  getKey(slug: string): Promise<WeeklyKey | null>
  getResult(attemptId: string): Promise<WeeklyResult | null>
  /** Writes the instant mark once; a second submit keeps the first. */
  insertResult(r: Omit<WeeklyResult, 'marked_at' | 'finalized_at' | 'essay_score' | 'term_review_score' | 'total' | 'qualifies'>): Promise<WeeklyResult>
  resultsByPhone(phone: string): Promise<WeeklyResult[]>
  listResults(): Promise<WeeklyResult[]>
  redemptionsByPhone(phone: string): Promise<Redemption[]>
  listRedemptions(): Promise<Redemption[]>
  addRedemption(r: Omit<Redemption, 'id' | 'at'>): Promise<void>
}

export function getWeeklyExamStore(): WeeklyExamStore {
  if (process.env.UNIT_EXAM_STORE === 'file') {
    if (process.env.NODE_ENV === 'production') throw new Error('UNIT_EXAM_STORE=file is for local testing only')
    return fileStore
  }
  return supabaseStore
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))
function row(r: Record<string, unknown>): WeeklyResult {
  return {
    ...(r as unknown as WeeklyResult),
    auto_score: Number(r.auto_score),
    essay_score: num(r.essay_score),
    term_review_score: num(r.term_review_score),
    total: num(r.total),
  }
}

// ═══════════════════════════════ Supabase ═══════════════════════════════

const db = () => getSupabaseAdmin()
function must<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

const supabaseStore: WeeklyExamStore = {
  async getKey(slug) {
    const r = await db().from('weekly_exam_keys').select('key').eq('slug', slug).maybeSingle()
    return (must(r)?.key as WeeklyKey) ?? null
  },
  async getResult(attemptId) {
    const r = must(await db().from('weekly_exam_results').select('*').eq('attempt_id', attemptId).maybeSingle())
    return r ? row(r) : null
  },
  async insertResult(r) {
    const ins = await db().from('weekly_exam_results').insert(r).select('*').maybeSingle()
    if (ins.error) {
      const existing = await this.getResult(r.attempt_id)
      if (existing) return existing
      throw new Error(ins.error.message)
    }
    return row(ins.data as Record<string, unknown>)
  },
  async resultsByPhone(phone) {
    const r = must(await db().from('weekly_exam_results').select('*').eq('phone', phone)) ?? []
    return r.map(row)
  },
  async listResults() {
    const out: WeeklyResult[] = []
    for (let from = 0; ; from += 1000) {
      const page = must(await db().from('weekly_exam_results').select('*').order('marked_at').range(from, from + 999)) ?? []
      out.push(...page.map(row))
      if (page.length < 1000) return out
    }
  },
  async redemptionsByPhone(phone) {
    return (must(await db().from('discount_redemptions').select('*').eq('phone', phone).order('at')) ?? []) as Redemption[]
  },
  async listRedemptions() {
    return (must(await db().from('discount_redemptions').select('*').order('at')) ?? []) as Redemption[]
  },
  async addRedemption(r) {
    must(await db().from('discount_redemptions').insert(r))
  },
}

// ═══════════════════════════════ local file ═══════════════════════════════

type FileDb = { results: WeeklyResult[]; redemptions: Redemption[] }
const FILE = path.join(process.cwd(), '.private', 'weekly-exam-dev-store.json')
const load = (): FileDb => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf-8')) : { results: [], redemptions: [] })
function save(d: FileDb) {
  mkdirSync(path.dirname(FILE), { recursive: true })
  writeFileSync(FILE, JSON.stringify(d, null, 1))
}

const fileStore: WeeklyExamStore = {
  async getKey(slug) {
    const f = path.join(process.cwd(), '.private', `${slug}.key.json`)
    return existsSync(f) ? (JSON.parse(readFileSync(f, 'utf-8')) as WeeklyKey) : null
  },
  async getResult(attemptId) {
    return load().results.find((r) => r.attempt_id === attemptId) ?? null
  },
  async insertResult(r) {
    const d = load()
    const existing = d.results.find((x) => x.attempt_id === r.attempt_id)
    if (existing) return existing
    const full: WeeklyResult = {
      ...r, essay_score: null, term_review_score: null, total: null, qualifies: false,
      marked_at: new Date().toISOString(), finalized_at: null,
    }
    d.results.push(full)
    save(d)
    return full
  },
  async resultsByPhone(phone) {
    return load().results.filter((r) => r.phone === phone)
  },
  async listResults() {
    return load().results
  },
  async redemptionsByPhone(phone) {
    return load().redemptions.filter((r) => r.phone === phone)
  },
  async listRedemptions() {
    return load().redemptions
  },
  async addRedemption(r) {
    const d = load()
    d.redemptions.push({ ...r, id: d.redemptions.length + 1, at: new Date().toISOString() })
    save(d)
  },
}
