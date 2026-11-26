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
-- scoreboard sums these by group. The table is closed to anon; the public
-- function below is the only read, and the admin functions after it are the
-- only writes.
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
                'badminton-boys', 'badminton-girls',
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

-- ---------------------------------------------------------------------------
-- Admin scoring
-- ---------------------------------------------------------------------------
-- The console adds, edits and deletes score rows through these. Each one
-- checks the same session token as admin_entries(), so anon never needs table
-- access. A null p_id inserts; otherwise the existing row is updated.

create or replace function public.admin_scores(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows jsonb;
begin
  if not exists (
    select 1 from public.admin_sessions
     where token = p_token and expires_at > now()
  ) then
    raise exception 'unauthorised' using errcode = 'P0001';
  end if;

  select coalesce(
           jsonb_agg(to_jsonb(s) order by s.created_at desc, s.id),
           '[]'::jsonb
         )
    into v_rows
    from public.score_entries s;

  return v_rows;
end;
$$;

create or replace function public.admin_save_score(
  p_token  text,
  p_id     uuid,
  p_group  text,
  p_event  text,
  p_points integer,
  p_note   text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id   uuid;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not exists (
    select 1 from public.admin_sessions
     where token = p_token and expires_at > now()
  ) then
    raise exception 'unauthorised' using errcode = 'P0001';
  end if;

  if p_points is null or p_points not between -1000 and 1000 then
    raise exception 'points must be a whole number between -1000 and 1000'
      using errcode = 'P0003';
  end if;

  if v_note is not null and char_length(v_note) > 160 then
    raise exception 'note is too long' using errcode = 'P0003';
  end if;

  if p_id is null then
    insert into public.score_entries (group_slug, event_slug, points, note)
    values (p_group, p_event, p_points, v_note)
    returning id into v_id;
  else
    update public.score_entries
       set group_slug = p_group,
           event_slug = p_event,
           points     = p_points,
           note       = v_note,
           updated_at = now()
     where id = p_id
    returning id into v_id;

    if v_id is null then
      raise exception 'score not found' using errcode = 'P0002';
    end if;
  end if;

  return v_id;
end;
$$;

create or replace function public.admin_delete_score(p_token text, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.admin_sessions
     where token = p_token and expires_at > now()
  ) then
    raise exception 'unauthorised' using errcode = 'P0001';
  end if;

  delete from public.score_entries where id = p_id;
  return found;
end;
$$;

revoke all on function public.admin_scores(text) from public;
revoke all on function public.admin_save_score(text, uuid, text, text, integer, text) from public;
revoke all on function public.admin_delete_score(text, uuid) from public;

grant execute on function public.admin_scores(text) to anon;
grant execute on function public.admin_save_score(text, uuid, text, text, integer, text) to anon;
grant execute on function public.admin_delete_score(text, uuid) to anon;
