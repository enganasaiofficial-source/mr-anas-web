-- =============================================================================
-- Migration 018 — /watch pages without codes, and lectures in several parts.
--
-- open  : true = anyone with the link watches, no code asked.
-- parts : [{ "title": "...", "drive_file_id": "..." }, ...] in watching order.
--         null = a single video, the page's own drive_file_id (as in 017).
--
-- The repository is public, so the Drive ids are still entered in the table
-- by hand and never written here.
--
-- Additive: existing pages keep their codes. Run ONCE, after 017.
-- =============================================================================

alter table public.watch_pages
  add column if not exists open  boolean not null default false,
  add column if not exists parts jsonb check (parts is null or jsonb_typeof(parts) = 'array');

comment on column public.watch_pages.open is 'true = no code needed, the link is enough.';
comment on column public.watch_pages.parts is 'Ordered videos [{title, drive_file_id}]; null = the single drive_file_id.';
