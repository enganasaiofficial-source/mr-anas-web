// One weekly exam with answers, events and results, read-only:
//   node scripts/export-weekly-exam.mjs <slug> <out.json>
// Students' names and phones are in the output: keep it outside every repo.
import nextEnv from '@next/env'
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'

nextEnv.loadEnvConfig(process.cwd())
const [slug, out] = process.argv.slice(2)
if (!slug || !out) throw new Error('usage: export-weekly-exam.mjs <slug> <out.json>')
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const must = (r) => { if (r.error) throw r.error; return r.data }

const attempts = must(await db.from('unit_exam_attempts').select('*').eq('exam_slug', slug).order('created_at').limit(1000))
if (attempts.length === 1000) throw new Error('1000 attempts: add paging')
const results = must(await db.from('weekly_exam_results').select('*').eq('exam_slug', slug).limit(1000))
const byId = new Map(results.map((r) => [r.attempt_id, r]))
const full = await Promise.all(attempts.map(async (a) => ({
  ...a,
  result: byId.get(a.id) ?? null,
  answers: must(await db.from('unit_exam_answers').select('question_id, value, rev, updated_at').eq('attempt_id', a.id)),
})))
const paper = must(await db.from('unit_exam_papers').select('slug, updated_at').like('slug', 'weekly-%'))
const keys = must(await db.from('weekly_exam_keys').select('slug, updated_at').like('slug', 'weekly-%'))
fs.writeFileSync(out, JSON.stringify({ slug, exported_at: new Date().toISOString(), attempts: full }, null, 1))
console.log(JSON.stringify({ attempts: full.length, submitted: full.filter((a) => a.submitted_at).length, results: results.length, paper, keys }))
