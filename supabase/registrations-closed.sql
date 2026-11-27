-- ===========================================================================
-- Heartian Hustle 3.0 — close public registration
-- ===========================================================================
--
-- Run this once in the Supabase SQL editor to stop direct POSTs with the
-- publishable key. The site switch (AQUIL_REGISTRATION.open = false) hides the
-- forms; this revokes the grant that lets anon insert at all.
--
-- The admin console and scoreboard keep working: they use SECURITY DEFINER
-- functions, not anon table access.
--
-- Reopen with supabase/registrations-open.sql.
-- ===========================================================================

revoke insert on public.batch_entries from anon;
revoke insert on public.team_entries  from anon;

-- Verify (should return no rows):
--   select grantee, privilege_type
--     from information_schema.role_table_grants
--    where table_schema = 'public'
--      and table_name in ('batch_entries', 'team_entries')
--      and grantee = 'anon'
--      and privilege_type = 'INSERT';
