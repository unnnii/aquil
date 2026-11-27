# Handoff — 26 Nov 2026

Written after the session that added the public scoreboard and the console's
score entry, and the follow-up that migrated the live database and checked the
board end to end. The earlier session moved the rulebook dates, closed badminton
(boys), reopened the girls' event and sent three events to spot registration.
`README.md` describes the site, its files and its decisions; `THEMES.md`
describes the two palettes. This file describes **where things stand right
now**.

## Registration is closed

As of **27 November 2026** both public forms are closed. `js/config.js` has
`window.AQUIL_REGISTRATION = { open: false, ... }`; `js/register.js` hides the
forms and refuses a submit, and `js/site.js` stops honouring `?event=`. The
event flags are untouched, so reopening is one boolean.

The switch is UX only. For a hard stop, run `supabase/registrations-closed.sql`
(revokes `INSERT` from `anon` on both entry tables); `registrations-open.sql`
reverses it. The admin console and scoreboard keep working because they go
through `SECURITY DEFINER` functions.

## Where things live

| | |
| --- | --- |
| Live site | https://unnnii.github.io/aquil/ |
| Mirror | https://aquilae.netlify.app/ — also deploys from `main`; if it lags, GitHub Pages is the canonical copy |
| Repo | https://github.com/unnnii/aquil, branch `main`, Pages from `/` |
| Database | Supabase project `rbmmhasdshbgxhjmshdk` |
| Admin console | https://unnnii.github.io/aquil/admin.html — unlisted, username `admin` |
| Head when this was written | this commit, assets at `?v=20261126d` (css), `?v=20261126b` (admin), `?v=20261126a` (scoreboard), `?v=20261127a` (config, register and site) |

There is still **no local clone**. Work went through the GitHub REST API only:
`PUT /contents/{path}` for one file, and blob → tree → commit → ref for atomic
multi-file commits. The helper and token lived at `~/.config/gh-aquil/` on that
machine and are **not** in the repo.

## Entry status

| Event | Slug | Form route | State |
| --- | --- | --- | --- |
| Table Tennis (Boys) | `table-tennis-boys` | Batch | Open |
| Table Tennis (Girls) | `table-tennis-girls` | Batch | Open |
| Chess | `chess` | Batch | Open |
| Carroms (Boys) | `carroms-boys` | Team | Open |
| Carroms (Girls) | `carroms-girls` | Team | Open |
| Football 7-a-side | `football-7s` | Team | Open |
| Basketball 3x3 | `basketball-3s` | Team | Open |
| Badminton (Boys) | `badminton-boys` | Team | **Closed** — `closed: true` |
| Badminton (Girls) | `badminton-girls` | Team | Open — reopened 23 Nov |
| Arm Wrestling | `arm-wrestling` | none | **Spot only** — `spot: true, disabled: true` |
| Throw In (Girls) | `throw-in-girls` | none | **Spot only** — `spot: true, disabled: true` |
| Penalty Shootout | `penalty-shootout` | none | **Spot only** — `spot: true, disabled: true` |

`table-tennis` and `carroms` also remain in `js/config.js`, `disabled` and
labelled "(unsplit)", purely so entries collected before 23 Nov still read
properly in the console and CSV. No form offers them.

**The split is live.** On 23 Nov 2026 the `team_entries.event` CHECK and
`batch_participants_valid()` were widened through the Supabase Management API and
verified end to end: anon-key inserts for `carroms-boys` and `table-tennis-boys`
returned 201 and were deleted again, while `carroms-mixed` was refused with
`23514`. The SQL below is what ran, kept for the record.

The OAuth MCP route never completed here — the browser callback did not reach
`127.0.0.1` — so the work used a **Supabase personal access token** at
`~/.config/supabase/token` (mode 600, full Management API). It is not in the
repo. Rotate it when done, as with the GitHub PAT. `~/.config/opencode/opencode.json`
now holds the Supabase MCP server config, unauthenticated.

```sql
alter table public.team_entries drop constraint if exists team_entries_event_check;
alter table public.team_entries add constraint team_entries_event_check check (event in (
  'carroms', 'carroms-boys', 'carroms-girls',
  'badminton', 'badminton-boys', 'badminton-girls',
  'football-7s', 'basketball-3s'
));

create or replace function public.batch_participants_valid(p jsonb)
returns boolean language sql immutable set search_path = public as $$
  select case
    when jsonb_typeof(p) is distinct from 'array' then false
    when jsonb_array_length(p) not between 1 and 300 then false
    else not exists (
      select 1 from jsonb_array_elements(p) as e
       where jsonb_typeof(e) is distinct from 'object'
          or coalesce(btrim(e->>'name'), '') = ''
          or coalesce(btrim(e->>'roll'), '') = ''
          or coalesce(e->>'year', e->>'class', '') not in ('1', '2', '3')
          or coalesce(e->>'event', '') not in (
               'table-tennis', 'table-tennis-boys', 'table-tennis-girls',
               'chess', 'arm-wrestling', 'penalty-shootout', 'throw-in-girls'
             )
    )
  end;
$$;
```

Then bring `supabase/schema.sql` in the repo into line with the same two
changes. It is already updated as of this commit, so a fresh install matches —
but the file cannot alter an existing table, which is why the `alter` above is
still needed on the live project.

`js/config.js` is the switchboard. `disabled` drops an event from the entry
routes; `closed` keeps it in the team dropdown but disabled, labelled "entries
closed"; `spot` marks it entered at the venue, with `disabled` alongside so no
form offers it. `register.html` opens with a "Spot registration only" notice
naming the three. Both forms re-check the flags at submit (`js/register.js`), so
a tampered dropdown or a stale cached page is refused with the right wording.

**This is a form-level lock, not a database one.** `batch_entries` still accepts
`arm-wrestling`, `penalty-shootout` and `throw-in-girls` in
`batch_participants_valid()`, and `team_entries` still accepts the badminton boys
slug. A direct POST with the public key would still land. Closing it properly
needs a trigger or a tightened anon policy in Supabase — not written yet.

## Scoreboard

`scoreboard.html` is in the nav and footer. It ranks the eleven groups by total
points, with ties sharing a rank, and refreshes every 30 seconds while visible.
The home page also carries the same live list under `#live-standings`, with a
small Refresh button and a link to the full page, but no TV mode. TV mode is the
button or `?tv=1`: it hides the site chrome and gives the eleven rows the full
viewport, so it fits a landscape TV and a vertical 1080×1920 screen without
scrolling. The button also asks for fullscreen.

The page reads `public_scoreboard()` and sums the rows by group. The table is
`public.score_entries` (`group_slug`, `event_slug`, `points`, optional `note`).
It is closed to anon; the `SECURITY DEFINER` function is the only public read.

**The live project has the migration.** `supabase/scoreboard.sql` ran through
the Management API on 26 Nov 2026: it created `score_entries`, the public read
and the three admin functions. Verified end to end with the anon key — a test
score was added, read back, edited and deleted, and `score_entries` refused a
direct anon insert with `42501`. The board now returns `[]` and shows the eleven
groups at zero until the first real result is posted. A fresh project still runs
the same file once; `supabase/schema.sql` has the same block for a first install.

## Score entry

The admin console has a **Scores** section under the entries table. It posts a
group, sport, points and optional note; Edit loads a row back into the form and
saves in place; Delete asks once. The sport list is every competition except the
two unsplit legacy slugs, and includes the spot events because they still earn
points.

Reads go through `admin_scores(token)`, writes through `admin_save_score(...)`
and `admin_delete_score(...)`. All three are SECURITY DEFINER, check the session
token, and keep `score_entries` closed to anon. `public_scoreboard()` is still
the only public read.

## Dates in the rulebook

All on `rules.html`, each inside its own event panel.

| Event | Date | Venue |
| --- | --- | --- |
| Chess | 25 & 26 November 2026 (Wed, Thu) | Room 301 |
| Carroms | 25 & 26 November 2026 (Wed, Thu) | Rooms 211 and 209 |
| Arm Wrestling | 26 & 27 November 2026 (Thu, Fri) | Main Lobby |
| Football 7-a-side | 26 & 27 November 2026 (Thu, Fri) | SH School Ground |
| Table Tennis | 26 & 27 November 2026 | English Lobby |
| Badminton | 23 November onwards | Badminton court, 3rd floor |
| Basketball 3x3 | 26 & 27 November 2026 | SH School Court |
| Penalty Shootout / Throw In | on the spot, 27 and 30 November | — |

The General instructions still say arm-wrestling **registration and weigh-in is
on 25 November in Room 414**. That was deliberately left: it is registration the
day before the event, not the event itself. Confirm with the organisers if the
move to 26–27 should drag registration with it.

## What changed, in order

1. `a5fc54ec` — **team form says team captain.** Four labels in
   `register-team.html`: Captain, Captain roll number, Captain year, Captain's
   contact number.
2. `3178f847` — **dates moved.** Chess and carroms to 25–26, arm wrestling and
   football to 26–27, arm wrestling venue to Main Lobby, football venue to
   "Ground".
3. `0e362103` — **football venue reverted** to SH School Ground; the date change
   from the previous commit stayed.
4. `f3726d36` — **badminton closed.** `closed: true` on both routes; team form
   options disabled and labelled; hint under the select; submit guard; `?event=`
   preset ignores closed slugs. Stamps moved to `?v=20261122a`.
5. `8a042736` — **three events spot-only.** `spot: true` plus `disabled: true`
   on arm wrestling, throw-in and penalty shootout; notice box at the top of the
   batch form; batch submit guard. Stamps moved to `?v=20261122b`.
6. `87692073` — **docs caught up.** README and this file recorded the dates,
   the closures and the no-clone workflow.
7. `d5ff9a26` — **badminton girls reopened.** `closed` removed from
   `badminton-girls`, its option selectable again, hint narrowed to the boys'
   event. Config stamp moved to `?v=20261123a`.
8. `b6d52729` — **docs follow.** README and this file recorded the reopening.
9. `01fe7e9d` — **gender split.** `table-tennis` → `-boys`/`-girls` (batch
   form), `carroms` → `-boys`/`-girls` (team form, two options). Old slugs stay
   as disabled "(unsplit)" entries. `supabase/schema.sql` widened to match.
   Config stamp moved to `?v=20261123b`. Live database migrated and verified
   the same day.
10. `19958d76` — **docs and migration note.** README and this file recorded the
    live migration and how it was run.
11. `284e1e16` — **points tables split.** `index.html` and `events.html` list
    Table Tennis and Carroms as boys/girls pairs, same points as before.
12. `41088f2f` — **docs.** README and this file followed the table change.
13. **chess ranking.** A required Chess ranking box on participant rows when
    the event is chess, stored as `ranking` in the participant object, printed
    in the console and CSV, capped at 60 characters by the validator. Stamps
    moved to `?v=20261125a`.
14. `ad199864` — **scoreboard fit and buttons.** TV mode pins the board to
    `100dvh` so the eleven rows share the height on a landscape TV; the toolbar
    moved to its own row, the "Updated" fact is short, and `.btn` resets the
    browser's native button styling. The scoreboard event list dropped the
    invalid `badminton` slug. Stamps moved to `?v=20261126a`.
15. `198ff659` — **score entry.** The console gained a **Scores** section:
    add, edit and delete for `score_entries` through `admin_scores()`,
    `admin_save_score()` and `admin_delete_score()`. `scoreboard.sql` now
    includes those functions; `scores-admin.sql` is the add-on for a project
    that already ran the earlier scoreboard migration. CSS and admin stamps
    moved to `?v=20261126b`.
16. `112e1e29` — **scoreboard live and TV header fixed.** Ran
    `supabase/scoreboard.sql` on the live project and verified add/read/edit/
    delete plus the anon lockout. In TV mode the Rank/Group/Points header now
    uses the same `8vw / 1fr / auto` grid as the rows, so the columns line up.
    CSS stamp moved to `?v=20261126c`.
17. `2497425d` — **scoreboard trim.** Removed the hero's Groups, Competitions
    and Updated facts and the bottom updated line, shrank the Refresh and TV
    mode buttons with `.btn-sm`, and added the `SHC Heartian Hustle 3.0` lockup
    at the top left of TV mode. CSS stamp moved to `?v=20261126d`.
18. *(this commit)* — **home standings.** `index.html` now loads
    `js/config.js` and `js/scoreboard.js` and renders the same live eleven-group
    list under `#live-standings`, with a small Refresh button and a link to the
    full scoreboard. No TV mode on the home page.
19. *(this commit)* — **registration closed.** `js/config.js` gained
    `AQUIL_REGISTRATION` with `open: false`; `js/register.js` hides both forms,
    shows the closure notice and refuses a submit; `js/site.js` stops honouring
    `?event=` while closed. The home page says registration is closed. New
    `supabase/registrations-closed.sql` and `registrations-open.sql` are the
    database-side lock and its reverse. Config, register and site stamps moved
    to `?v=20261127a`.

## Gotchas

- **The team form's event list is hardcoded** in `register-team.html`. A config
  flag alone will not remove an option there; it must be edited in the markup.
  The batch form's per-participant list *is* built from `AQUIL_INDIVIDUAL_EVENTS`.
- **Version stamps.** `css/style.css` is at `?v=20261126d`; `js/admin.js` at
  `?v=20261126b`; `js/scoreboard.js` at `?v=20261126a`; `js/config.js`,
  `js/register.js` and `js/site.js` at `?v=20261127a`. Bump whenever the
  referenced file changes. HTML carries no stamp and is not cached for long.
- **Admin console side effects.** Stats and the sport picker are built from
  `AQUIL_ACTIVE_EVENTS`, so arm wrestling, throw-in and penalty shootout dropped
  out of the filter. Their existing rows still show in the unfiltered Batch
  list. The console's column headers still say "Captain".
- **Nav parity.** `schedule.html` marks Programme with `aria-current="page"`, so
  string-anchored nav edits that assume `<a href="schedule.html">Programme</a>`
  fail on that one page.
- **Testing the console** without the password: insert a row into
  `admin_sessions` with a token and a future `expires_at`, put it in
  `sessionStorage.aquil_admin_token`, then delete the session afterwards.
- **CSV** exports the current tab and filters only; the blob URL is revoked on a
  timer.
- **Scoreboard migration.** The page calls `public_scoreboard()`; the live
  project has the table and all four functions as of 26 Nov 2026. A fresh
  project needs `supabase/scoreboard.sql` (or `scores-admin.sql` if the table
  already exists). A 404 from the RPC is treated as no scores, not an error, and
  the console says "Scores are not available yet" rather than failing silently.
- **TV mode.** `?tv=1` only adds the layout class. Fullscreen needs the button
  gesture; Esc leaves fullscreen but keeps TV mode until the button is pressed
  again.

## Open items

1. **Rotate the GitHub PAT.** A fine-grained token was pasted into a chat twice
   across these sessions. Nothing in the repo depends on it.
2. **No database-level lock** for closed or spot-only events (see above). The
   form guards are bypassable by anyone reading `js/config.js`.
3. **`schedule.html` is still a stub** ("23 – 30 Nov"), even though every date
   lives on the rules page now.
4. **Arm-wrestling registration line** still says 25 November in Room 414.
5. **Existing rows are untouched.** Any badminton or spot-event entries collected
   earlier are still in `team_entries` / `batch_entries`; delete them from the
   console if they should not count.
6. **Dead CSS:** `.index`, `.index-row`, `.asks`. Nothing references them.
7. **Mobile was only spot-checked.** If a page clips a long word, measure the
   string rather than guessing: `.hero h1` is `clamp(2.4rem, 8vw, 6rem)`.
8. **The points table scrolls sideways** inside its own box on phones, by design.
9. **Run `supabase/scoreboard.sql`** on the live project before scores can
   appear, or `supabase/scores-admin.sql` if the score table is already there.
10. **Score entry now ships in the console.** Add a row once the migration has
    run and confirm the public board picks it up within 30 seconds.

## If something looks wrong

1. Check the head sha and the `?v=` stamp on the live page.
2. Check that Pages built the head commit.
3. Read `js/config.js` first: if an event is missing from a form, the flag there
   is the usual reason.
4. Query the database directly: `select event, count(*) from team_entries group by event;`
5. Reproduce a submission on the live form, read the row, delete it.
6. For the scoreboard, check `public_scoreboard()` exists and
   `select * from score_entries;` has rows. For the console's Scores section,
   check `admin_scores`, `admin_save_score` and `admin_delete_score` exist.
