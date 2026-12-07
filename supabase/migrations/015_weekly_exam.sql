-- =============================================================================
-- Migration 015 — the weekly comprehensive exam (امتحان الجمعة الشامل).
--
-- Plan: mr-anas-hq/brain/plans/2026-12-weekly-comprehensive-exam/plan.md
--
-- The attempts, answers and events reuse the unit-exam tables (011): one row
-- per (exam_slug, phone) already gives one attempt per student per week. What
-- is new:
--
--   weekly_exam_keys       the answer key for INSTANT marking. Server-only.
--                          Like the papers, it never passes through git — it
--                          comes from the owner's machine as a pasted SQL file.
--   weekly_exam_results    the mark of one attempt: instant part (mcq + term)
--                          on submit, essays later, and the total.
--   discount_redemptions   when a student's 5%-per-exam balance is spent.
--
-- Same rule as every table on this site: RLS on, no public policies. Only the
-- server (service role) reads or writes.
--
-- Run ONCE in the Supabase SQL Editor, after 014.
-- =============================================================================

-- ── The key (never sent to a browser) ────────────────────────────────────────
create table if not exists public.weekly_exam_keys (
  slug        text primary key,
  key         jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.weekly_exam_keys enable row level security;
comment on table public.weekly_exam_keys is
  'Answer keys of the weekly exams, for marking on submit. Server only; uploaded from the owner''s machine, never in git.';

-- ── One result per attempt ───────────────────────────────────────────────────
create table if not exists public.weekly_exam_results (
  attempt_id        uuid primary key references public.unit_exam_attempts (id) on delete cascade,
  exam_slug         text not null,
  phone             text not null,
  auto_score        numeric(5,1) not null,          -- mcq + matched terms
  auto_max          integer not null,               -- 40
  pending_terms     jsonb not null default '[]',    -- term ids that did not match: reviewed by a person
  wrong_by_lesson   jsonb not null default '{}',    -- {"2-3": 2, ...} — what the student sees
  essay_score       numeric(5,1),                   -- null until the weekly essay marking
  term_review_score numeric(5,1),                   -- marks given to pending terms on review
  max_score         integer not null,               -- 70
  total             numeric(5,1),                   -- set when essays are marked
  qualifies         boolean not null default false, -- total >= 90% of max_score
  marked_at         timestamptz not null default now(),
  finalized_at      timestamptz
);
create index if not exists weekly_exam_results_phone_idx on public.weekly_exam_results (phone);
create index if not exists weekly_exam_results_slug_idx on public.weekly_exam_results (exam_slug);
alter table public.weekly_exam_results enable row level security;

-- ── The discount being spent ─────────────────────────────────────────────────
-- 5% for every exam with qualifies = true, capped at 50%, spent once on any
-- package. The exams spent are listed, so they can never count twice; exams
-- that qualify later start a new balance.
create table if not exists public.discount_redemptions (
  id          bigint generated always as identity primary key,
  phone       text not null,
  percent     integer not null check (percent > 0 and percent <= 50),
  exam_slugs  text[] not null,
  note        text,
  by_user     text not null,
  at          timestamptz not null default now()
);
create index if not exists discount_redemptions_phone_idx on public.discount_redemptions (phone);
alter table public.discount_redemptions enable row level security;

-- ── Sanity check after running ───────────────────────────────────────────────
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename in ('weekly_exam_keys', 'weekly_exam_results', 'discount_redemptions');
--   three rows, rowsecurity = true on all of them.
