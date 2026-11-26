-- ===========================================================================
-- Heartian Hustle 3.0 — admin scoring migration
-- ===========================================================================
--
-- Run this once on the live project (rbmmhasdshbgxhjmshdk) from the Supabase
-- dashboard: SQL Editor, New query, paste, Run. It is safe to re-run.
--
-- Use this file if the project already ran the original supabase/scoreboard.sql.
-- If it has not run that file yet, run the updated scoreboard.sql instead: it
-- now creates the score table, the public read and these admin functions in one
-- pass. A fresh install gets everything from supabase/schema.sql.
--
-- The functions check the admin session token, so anon never gets table access.
--
-- After running, verify with a signed-in token from the console, or confirm the
-- guard works (this should raise "unauthorised"):
--   select public.admin_scores('not-a-token');
-- ===========================================================================

-- Fail clearly if the score table is not there yet, instead of creating these
-- functions against a missing relation.
do $$
begin
  if to_regclass('public.score_entries') is null then
    raise exception 'public.score_entries is missing: run supabase/scoreboard.sql first';
  end if;
end;
$$;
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
