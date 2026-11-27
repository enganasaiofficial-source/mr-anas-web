-- =============================================================================
-- Migration 015 — كشف الحساب (the finance ledger).
--
-- One row per money movement: a platform settlement, centre income, an expense,
-- or anything else. Unlike finance_months (a plan with one total per month),
-- every line here is a real amount with its own date and state:
--   direction  'in'  = money that comes to the owner, 'out' = money he pays.
--   status     'due' = owed and not settled yet, 'done' = arrived or paid,
--              'deferred' = agreed to settle later.
--
-- No policies: read and written only through the service key on the server,
-- after requireAdmin(), like the other finance tables.
--
-- Run ONCE in the Supabase SQL Editor, after 014. The opening rows are inserted
-- only when the table is empty, so running it twice does not duplicate them.
-- =============================================================================

create table if not exists public.finance_ledger (
  id          uuid primary key default gen_random_uuid(),
  entry_date  date not null,
  party       text not null check (char_length(party) between 1 and 60),
  direction   text not null check (direction in ('in', 'out')),
  amount      numeric(12, 2) not null check (amount >= 0),
  status      text not null check (status in ('due', 'done', 'deferred')),
  period      text check (char_length(period) <= 60),
  note        text check (char_length(note) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.dashboard_users (id) on delete set null
);

create index if not exists finance_ledger_date_idx on public.finance_ledger (entry_date desc);

alter table public.finance_ledger enable row level security;

comment on table public.finance_ledger is
  'كشف الحساب: one row per money movement. Shape: LedgerEntry in lib/ledger.ts.';

-- ── Opening rows (reviewed 2026-11-05 against the Code Up dashboard) ─────────
insert into public.finance_ledger (entry_date, party, direction, amount, status, period, note)
select * from (values
  (date '2026-10-05', 'Code Up', 'in', 2372.00, 'done', '29/9 – 2/10',
   'تسوية سبتمبر: محصّل 3,192، ونصيب المنصة 820. فيها اشتراك ترم بخصم 20% (88 من نصيبي).'),
  (date '2026-11-05', 'Code Up', 'in', 11887.75, 'due', '3/10 – 31/10',
   'تسوية أكتوبر: 59 بند، ومحصّل 15,909، ونصيب المنصة 4,021.25. فيها خصمين ترم 20% (176 من نصيبي). مطابقة للوحة Code Up.'),
  (date '2026-11-07', 'Code Up', 'in', 135.00, 'deferred', '2/10',
   'حجز ندى قباري (شهري، 2/10 الساعة 6:25 م) وقع بين التقريرين. حسابها بيتقفل آخر نوفمبر.')
) as seed(entry_date, party, direction, amount, status, period, note)
where not exists (select 1 from public.finance_ledger);

-- ── Check ────────────────────────────────────────────────────────────────────
select entry_date, party, direction, amount, status from public.finance_ledger order by entry_date;
