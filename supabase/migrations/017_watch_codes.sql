-- =============================================================================
-- Migration 017 — lecture pages behind one-student codes (/watch/[slug]).
--
-- A lecture video (a Google Drive file) shown only to students holding a code.
-- The repository is public, so neither the Drive file id nor the codes live in
-- it: the page reads both from here.
--
-- One code = one student: the first device that enters it claims it
-- (device_hash), and the same code on any other device is refused. To free a
-- code for a student who changed phone: set device_hash = null on its row.
--
-- Codes are stored as sha256(code) hex, never in plain text.
--
-- Same rule as every table on this site: RLS on, no public policies. Only the
-- server (service role) reads or writes.
--
-- Run ONCE in the Supabase SQL Editor, after 016.
-- =============================================================================

create table if not exists public.watch_pages (
  slug           text primary key check (slug ~ '^[a-z0-9-]{4,64}$'),
  eyebrow        text not null,
  title          text not null,
  drive_file_id  text not null check (drive_file_id ~ '^[A-Za-z0-9_-]{10,100}$'),
  expires_at     timestamptz,
  created_at     timestamptz not null default now()
);
alter table public.watch_pages enable row level security;
comment on table public.watch_pages is
  'Lecture pages at /watch/[slug]: the Drive video behind codes. Server-side reads only.';

create table if not exists public.watch_codes (
  code_hash   text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  page        text not null references public.watch_pages(slug) on delete cascade,
  label       text,
  device_hash text,
  claimed_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists watch_codes_page_idx on public.watch_codes (page);
alter table public.watch_codes enable row level security;
comment on table public.watch_codes is
  'One-student codes for /watch pages. sha256 of the code only. device_hash = first device that used it; null it to free the code.';
