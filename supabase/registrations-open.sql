-- ===========================================================================
-- Heartian Hustle 3.0 — reopen public registration
-- ===========================================================================
--
-- Run this after setting AQUIL_REGISTRATION.open back to true in
-- js/config.js. It restores the INSERT grant that
-- supabase/registrations-closed.sql removed.
--
-- The RLS policies and the entry constraints are unchanged.
-- ===========================================================================

grant insert on public.batch_entries to anon;
grant insert on public.team_entries  to anon;

-- Verify (should return two rows):
--   select table_name, privilege_type
--     from information_schema.role_table_grants
--    where table_schema = 'public'
--      and table_name in ('batch_entries', 'team_entries')
--      and grantee = 'anon'
--      and privilege_type = 'INSERT';
