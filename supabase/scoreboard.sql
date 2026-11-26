-- ===========================================================================
-- Heartian Hustle 3.0 — scoreboard migration
-- ===========================================================================
--
-- Run this once on the live project (rbmmhasdshbgxhjmshdk) from the Supabase
-- dashboard: SQL Editor, New query, paste, Run. It is safe to re-run.
--
-- supabase/schema.sql already contains the same table and function for a fresh
-- install. This file exists because schema.sql is a first-install script and
-- does not alter an existing project.
--
-- After running, verify:
--   select count(*) from public.score_entries;
--   select public.public_scoreboard();
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Scoreboard
-- ---------------------------------------------------------------------------
-- One row per scoring result: a group earns points in an event. The public
-- scoreboard sums these by group. The table is closed to anon; the function
-- below is the only public read. Admin add/edit is a later change, so until
-- then rows can be inserted from the SQL editor.
create table if not exists public.score_entries (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  group_slug  text not null check (group_slug in (
                'bcom-tax-a-mcom', 'bcom-tax-b', 'bcom-ca-msw',
                'bcom-fa-msc-evs', 'bcom-ba', 'bsc-msc-psy',
                'bba-im-bsw', 'bba-ba-lsm', 'bca-msc-ai',
                'bsc-ca-bcom-tt-gt', 'ba-ma-eng-bsc-eco'
              )),
  event_slug  text not null check (event_slug in (
                'table-tennis-boys', 'table-tennis-girls', 'table-tennis',
                'chess', 'arm-wrestling', 'penalty-shootout', 'throw-in-girls',
                'carroms-boys', 'carroms-girls', 'carroms',
                'badminton-boys', 'badminton-girls', 'badminton',
                'football-7s', 'basketball-3s'
              )),
  points      integer not null check (points between -1000 and 1000),
  note        text check (char_length(note) <= 160)
);

create index if not exists score_entries_group_idx
  on public.score_entries (group_slug);

create index if not exists score_entries_event_idx
  on public.score_entries (event_slug);

create index if not exists score_entries_created_idx
  on public.score_entries (created_at desc);

alter table public.score_entries enable row level security;

revoke all on public.score_entries from anon, authenticated;

create or replace function public.public_scoreboard()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'group_slug', s.group_slug,
    'event_slug', s.event_slug,
    'points', s.points,
    'updated_at', s.updated_at
  ) order by s.created_at, s.id), '[]'::jsonb)
  from public.score_entries s;
$$;

revoke all on function public.public_scoreboard() from public;
grant execute on function public.public_scoreboard() to anon;

