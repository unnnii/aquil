# Heartian Hustle 3.0, event website

> **If you are an AI agent opening this repository: read this whole file before you change anything.**
> It is the single source of truth for what exists, what was decided and what is left to do.
> For the state of play at the end of a session, read `HANDOFF.md` as well; for the
> two themes and how to swap them, `THEMES.md`.
> Do not redesign from scratch and do not introduce a framework.

A static, multi-page website for **Heartian Hustle 3.0**, an intra-college multi-sport tournament running **23 – 30 November 2026** across nine competitions: five individual, one double and three group.

| | |
| --- | --- |
| Live site | https://unnnii.github.io/aquil/ — canonical |
| Mirror | https://aquilae.netlify.app/ — deploys from `main`, **currently stale**; see Status below |
| Repository | https://github.com/unnnii/aquil |
| Stack | plain HTML, CSS, JavaScript. No framework, no build step, no bundler |
| Fonts | Albert Sans 400/500/700/800, JetBrains Mono 500, served by Google Fonts |
| Hosting | GitHub Pages, branch `main`, folder `/` |
| Design system | Hallmark v2.0.0 structure, restyled to the 2026 deck: indigo night, gold hairlines, lime action, Albert Sans |
| Registration | **two forms**, **closed for now** (27 Nov 2026): `AQUIL_REGISTRATION.open = false` hides both; see "Closing and reopening" |
| Fees | **not mentioned anywhere.** The site says nothing about a price, and nothing about being free |

## Status, 27 November 2026

Both public entry forms are closed. This is the state at the commit that closed
them; it is deliberately more specific than the summary table below.

| Area | State |
| --- | --- |
| Online forms | **Closed.** `AQUIL_REGISTRATION.open = false` in `js/config.js`; both forms hide, the submit guard refuses, and `?event=` is inert. |
| Database insert lock | **Not applied.** The publishable key is public, so a direct POST can still insert until `supabase/registrations-closed.sql` runs. |
| GitHub Pages | Live at `2e8c5f8`; `register.html` serves the closure notice and the `?v=20261127a` stamps. |
| Netlify mirror | **Stale at `112e1e29`.** Deploys for `2497425d`, `bfb13f71`, `fb238c5e` and `2e8c5f8` are all in `error`; the mirror still serves the old forms. Fix or disable it in Netlify. |
| Admin console | Unaffected; it uses the `admin_*` functions. |
| Scoreboard | Unaffected; `public_scoreboard()` is still the only public read. |
| Spot events | Venue-only. The site cannot close the physical desk; the closure notice says they are entered at the venue. |
| Cached pages | GitHub Pages caches for about 10 minutes, so a stale tab can still submit until the database lock runs. |

**Run this now** in the Supabase SQL editor:

    revoke insert on public.batch_entries from anon;
    revoke insert on public.team_entries  from anon;

Verify — this should return no rows:

    select grantee, privilege_type
      from information_schema.role_table_grants
     where table_schema = 'public'
       and table_name in ('batch_entries', 'team_entries')
       and grantee = 'anon'
       and privilege_type = 'INSERT';

The admin console and scoreboard keep working because they call
`SECURITY DEFINER` functions, which run as the owner, not as `anon`.

## Status at a glance

| Area | State | Notes |
| --- | --- | --- |
| Page structure | Done | 8 pages plus a 404 and an unlisted admin console |
| Event list | Done | the rulebook's events, with table tennis and carroms split into boys and girls routes. Badminton (Boys) is closed while the girls' route is open; arm wrestling, throw-in and penalty shootout are spot-registration only. The flags live in `js/config.js` |
| Entry status | **Closed for now** | `AQUIL_REGISTRATION.open = false` hides both forms; the event flags are unchanged. See Status above |
| Points table | Done | one row per entry route on `index.html` and `events.html`; table tennis and carroms print separately for boys and girls, points identical |
| Design system | Done | Hallmark Sport theme, token-driven, responsive to 360px |
| Colour modes | Done | **dark only.** No switch: the palette is the sponsorship deck's, and the glow behind every page is a fixed layer |
| Mobile nav | Done | JS enhanced; falls back to a wrapped row without JS |
| Batch form | Done | `register.html`, posts to Supabase `batch_entries` |
| Team form | Done | `register-team.html`, posts to Supabase `team_entries` |
| Entry storage | Live | Supabase project `rbmmhasdshbgxhjmshdk`; schema in `supabase/schema.sql` |
| Spam and duplicates | Done | one entry per captain roll, one per captain per team event, a 120-per-5-minute insert ceiling in `entry_limits`, and delete on every console row |
| Admin console | Done, **unlisted** | `admin.html`, username and password, per-sport views, search, CSV, score entry |
| Scoreboard | Done | `scoreboard.html`, eleven groups, tie-aware ranking, 30-second refresh and TV mode; the home page carries the same live list without TV mode |
| Score entry | Done | admin add/edit/delete for `score_entries`, behind `admin_scores()`, `admin_save_score()` and `admin_delete_score()` |
| Event content | Done | the 2026 rulebook is on `rules.html`: general instructions, then each event's rules, date, time and venue |
| Eligibility | Intra-college | students of the host college only, checked by roll number and ID |
| Analytics | None | deliberately. No cookies, nothing loaded from third parties except the font files |

## The competitions

| Event | Slug | Format | Form | Status |
| --- | --- | --- | --- | --- |
| Table Tennis (Boys) | `table-tennis-boys` | Singles knockout, best of five games to 11 | Batch | Open |
| Table Tennis (Girls) | `table-tennis-girls` | Singles knockout, best of five games to 11 | Batch | Open |
| Chess | `chess` | Knockout, 10 minutes each side | Batch | Open |
| Penalty Shootout | `penalty-shootout` | Five kicks each, sudden death if level | — | **Spot** |
| Carroms (Boys) | `carroms-boys` | Knockout, two boards side by side, 2 or more | Team | Open |
| Carroms (Girls) | `carroms-girls` | Knockout, two boards side by side, 2 or more | Team | Open |
| Badminton (Boys) | `badminton-boys` | Doubles knockout, best of three, 2 or more | Team | **Closed** |
| Badminton (Girls) | `badminton-girls` | Doubles knockout, best of three, 2 or more | Team | Open |
| Football 7-a-side | `football-7s` | Groups then knockout, 10 or more | Team | Open |
| Basketball 3x3 | `basketball-3s` | Groups then knockout, 3 or more | Team | Open |
| Arm Wrestling | `arm-wrestling` | Weight-category knockout, best of three pulls | — | **Spot** |
| Throw In (Girls) | `throw-in-girls` | Football throw-in for distance, girls only | — | **Spot** |

**Three flags, one place.** `js/config.js` decides what each form offers, and everything else follows it:

- `disabled: true` keeps the event's code but drops it from every entry route. The points table still prints it.
- `closed: true` keeps the event in the team form's dropdown, greyed out as "entries closed", and `js/register.js` refuses it at submit. Badminton (Boys) uses this; the girls' event was closed and has reopened.
- `spot: true` marks an event as entered at the venue. `disabled: true` rides along so the forms stop offering it, and `register.html` opens with a "Spot registration only" box naming it.

Changing a flag is a one-line edit with no migration. Nothing is deleted: the slugs, the database values and any rows already collected stay in place.

**Minimums, not maximums.** A team event states the smallest squad it will accept, counted as the listed players. The captain is the team's contact, not an automatic player: if they play, they add themselves as a member. Basketball 3, football 10, badminton 2, carroms 2. There is no upper limit. `minPlayers` in `js/config.js` drives the browser check and `team_entries_min_players` enforces the same rule in Postgres.

The entry list lives in **three** places and must stay in sync:

1. `js/config.js`, `AQUIL_EVENTS`: slug, label, `kind`, plus `minPlayers`, `disabled`, `closed` and `spot`. This is the list every script reads; the forms, the admin filter and the admin stats are all built from it.
2. `register-team.html`, the team event select (six events)
3. `supabase/schema.sql`, the same slugs in CHECK constraints. A new slug must be added to the live database **before** the form is deployed, or Postgres rejects the entry with a check violation.

The points table is a fourth copy, but it is content rather than an entry route: `index.html`, `events.html` and `rules.html` print the same nine rows by hand, disabled events included, so an event change touches all three tables too.

The batch form has no event list in its markup: `js/register.js` builds each participant row's event select from `AQUIL_INDIVIDUAL_EVENTS`, which is `AQUIL_EVENTS` filtered to active individual events. That is why disabling an event needs no HTML edit.

Links of the shape `register.html?event=chess` preselect the event on the first participant row; `register-team.html?event=football-7s` picks the event in the select and tops up the squad rows to the minimum (see `js/site.js` and `js/register.js`).

## The two forms

| | Batch | Team |
| --- | --- | --- |
| Page | `register.html` | `register-team.html` |
| Covers | Table tennis boys and girls, plus chess. Arm wrestling, throw-in and penalty shootout are spot-registration only and named in the form's notice | Carroms boys and girls, badminton girls, football 7-a-side, basketball 3x3. Badminton (Boys) is listed but closed |
| Who fills it in | one batch captain, on behalf of the batch | one team captain, on behalf of the team |
| Submissions | one per batch, however many participants | one per team |
| Extra data | the captain's group, then one row per participant with name, year, roll and event | the captain's class, year and group, then one row per member with name, course, year and roll |
| Cross-link | hero button to the team form | hero button to the batch form |

**Closed and spot-only events are refused twice.** The controls stop offering them, and `js/register.js` re-checks `closed` and `disabled` at submit, so a hand-edited page or a page cached before the change cannot post one. The wording follows the flag: "Entries for Badminton (Boys) have closed." against "Arm Wrestling takes spot registration only. Enter at the venue."

**Why batch captains, not individuals.** The individual events were previously self-service, one row per person ticking up to five sports. That produced duplicate people, mismatched roll numbers and no single contact for a batch. Now one captain owns the list, which matches how the college actually collects names and makes the desk check one call instead of thirty.

**A participant row is one entry, not one person.** Someone playing chess and table tennis appears twice, once per event. That keeps the database flat and makes the per-sport counts in the admin console exact.

## Closing and reopening registration

Both public forms are behind one switch. It was set to `false` on 27 November
2026, after the event had started.

### The site switch

`window.AQUIL_REGISTRATION` in `js/config.js`:

    window.AQUIL_REGISTRATION = {
      open: false,
      message: 'Online registration is closed for now. ...'
    };

- `open: false` — `js/register.js` hides both forms, shows the closure notice,
  refuses a submit, and `js/site.js` stops honouring `?event=`. The participant
  and member row builders never run.
- `open: true` — the old behaviour returns. The event flags are untouched.
- Bump the `?v=` stamps on `js/config.js`, `js/register.js` and `js/site.js`
  when you change it. The current stamps are `?v=20261127a`.

### The database lock

The switch is UX, not a lock. The publishable key is public and a direct POST
can bypass the browser, and the stale Netlify mirror has the old JavaScript.
Revoke the grant:

    revoke insert on public.batch_entries from anon;
    revoke insert on public.team_entries  from anon;

Verify — this should return no rows:

    select grantee, privilege_type
      from information_schema.role_table_grants
     where table_schema = 'public'
       and table_name in ('batch_entries', 'team_entries')
       and grantee = 'anon'
       and privilege_type = 'INSERT';

The admin console and scoreboard keep working because they call
`SECURITY DEFINER` functions, which run as the owner, not as `anon`.

### Reopening

1. Run `supabase/registrations-open.sql` (the two `grant insert` statements).
2. Set `AQUIL_REGISTRATION.open = true` in `js/config.js`.
3. Bump the three stamps and commit. Pages deploys in about 30 seconds.
4. Submit one test batch and one test team entry, then delete them in the
   console.

### What does not change

- The event records, their `disabled` / `closed` / `spot` flags, the points
  tables and the database constraints are untouched.
- Existing entries are untouched.
- The three spot events remain venue-only; closing the site does not close the
  desk.
- The admin console and scoreboard are unaffected.

### Netlify mirror

`aquilae.netlify.app` is the mirror. Its last successful deploy is `112e1e29`
(26 November, 06:33 UTC). Every deploy since `2497425d` has ended in `error`,
including the closure commit `2e8c5f8`. It is still serving the old forms, so it
can still accept entries until the database lock runs. GitHub Pages is the
canonical copy. Either fix the Netlify deploy or disable the mirror.

## Known issues at the 27 November closure

Found while auditing the repo on the day registration closed. The first group is
worth fixing before the next event; the rest is cleanup.

| # | Severity | Issue | State |
| --- | --- | --- | --- |
| 1 | High | `supabase/schema.sql` seeds `admin` with a placeholder password. If the live project was seeded before that was changed, the console is open to anyone who reads the public repo. | **Verify and rotate now.** Not tested. |
| 2 | High | Five wrong passwords lock the `admin` username for 15 minutes, and the username is documented. Anyone can lock the organisers out during an event. | Open. `admin_login` refuses a correct password while locked. |
| 3 | High | `login_attempts` grows without bound: an unknown username skips bcrypt and inserts a row on every attempt. | Open. Do not insert for unknown usernames, or rate-limit. |
| 4 | High | Closed and spot-only events are enforced in JavaScript only. A direct POST with the publishable key can still insert `arm-wrestling`, `penalty-shootout`, `throw-in-girls` or `badminton-boys`. | Open. The database lock above stops all inserts; a per-event trigger is not written. |
| 5 | High | `team_entries_min_players` has no case for `carroms-boys` or `carroms-girls`, so the two-player minimum is not enforced in Postgres. The client does enforce it. | Open. Add the two cases and re-run the constraint. |
| 6 | High | `team_entries.members` is only checked as an array: empty objects, blank names, bad years and very large arrays pass a direct POST. | Open. Add a member validator and a length cap. |
| 7 | Medium | The Netlify mirror is stale and its recent deploys error. It still serves the old forms. | See above. |
| 8 | Medium | `?event=` ignored `disabled` but not `closed`, so a closed event could be preselected. | **Fixed** in `2e8c5f8`. |
| 9 | Medium | The team submit guard checks `closed` but not `disabled`; a tampered page can post legacy `carroms` or `badminton` team slugs. | Open. Add `picked.disabled` to the guard. |
| 10 | Medium | `?tv=1` on `index.html` hides the site chrome but the home page has no TV button, so there is no way out except editing the URL. | Open. Only honour `?tv=1` on `scoreboard.html`. |
| 11 | Medium | The spot-registration notice on `register.html` is hardcoded, not derived from `AQUIL_EVENTS`. | Open. It will go stale when a flag changes. |
| 12 | Medium | The site collects names, roll numbers and phone numbers with only a "read the rules" checkbox and no privacy or retention note. | Open. Add a short privacy note. |
| 13 | Medium | `schedule.html` is a bare stub during a live event, although every date is on `rules.html`. | Open. Build it from the known dates or link to the rules page. |
| 14 | Medium | `apps-script/Code.gs` is described as a fallback but still expects the pre-18-Nov payload (`full_name`, `height`, `weight`, `squad`). | Open. Mark it as historical or delete it. |
| 15 | Low | Dead CSS: `.index`, `.index-row`, `.asks`. | Open. |
| 16 | Low | `setStatus(text, state)` in `js/scoreboard.js` shadows the module `state`. | Open. Rename the parameter. |
| 17 | Low | The admin sport filter is not cleared when switching Batch/Team, so it can show an empty list. | Open. |
| 18 | Low | No tests, CI or lint config. | Open. |
| 19 | Low | `admin_sessions` stores session tokens in plaintext. | Open. Low risk at this scale. |
| 20 | Low | `public_scoreboard()` returns raw rows rather than aggregates. | Fine at this scale; no action. |

## File map

    aquil/
    |-- index.html          Hero, points table, entry
    |-- events.html         Points table, and the note that captains enter players
    |-- rules.html          The 2026 rulebook: instructions, points, rules by event, contacts
    |-- schedule.html       Programme stub: the dates, pending the day sheets
    |-- register.html       Batch form: captain details, then one row per participant
    |-- register-team.html  Team form: event, captain, one row per member
    |-- scoreboard.html     Public group standings, with a full-screen TV mode
    |-- admin.html          Unlisted organiser console: sign in, entries, scores, CSV
    |-- 404.html            Not-found page
    |-- css/style.css       The whole design system. Hallmark stamp on line 1, tokens next
    |-- js/config.js        Supabase URL, key, registration switch, events, courses, groups, years, labels
    |-- js/site.js          Mobile nav, ?event= preselect, footer year
    |-- js/register.js      Builds the row editors, validates, posts both forms, honours the closure switch
    |-- js/scoreboard.js    Reads public_scoreboard(), ranks the groups, TV mode
    |-- js/admin.js         Sign in, filters, CSV, and score add/edit/delete
    |-- supabase/schema.sql Tables, constraints, RLS, admin login and scoring functions
    |-- supabase/scoreboard.sql One-off score table and public read migration
    |-- supabase/scores-admin.sql One-off admin scoring migration
    |-- supabase/registrations-closed.sql  Revoke anon INSERT on both entry tables
    |-- supabase/registrations-open.sql    Restore the INSERT grant
    |-- apps-script/Code.gs Superseded Google Sheets receiver, kept as a fallback
    |-- .nojekyll           Stops GitHub Pages running Jekyll
    |-- README.md           This file

No `package.json`, no lockfile, no build output. The repository is the site.

## Batch form fields

| Field | `name` | Control | Required | Notes |
| --- | --- | --- | --- | --- |
| Full name | `captain` | text, autocomplete name | yes | the batch captain |
| Roll number | `captain_roll` | text | yes | checked at the desk on the day |
| Class | `captain_class` | text | yes | typed in words, e.g. `B.Com Tax A` |
| Year | `captain_year` | select | yes | 1, 2, 3 |

| Group | `batch_group` | select, eleven groups | yes | replaces specialisation; one group per batch |
| Contact number | `phone` | tel, autocomplete tel | yes | one number per batch; WhatsApp accepted |
| Participants | `participants` | generated rows, added and removed in the page | at least one | each row is name, year, roll, event, plus a chess ranking when the event is chess |
| Rules | `agree_rules` | checkbox | yes | |
| hidden | `_gotcha` | | | traps bots |

The year select offers 1st, 2nd and 3rd year; the event select offers only the active individual events. Picking **Chess** reveals a **Chess ranking** box on that row, and the row cannot be submitted without it; the box disappears again if the event changes. The value travels in the participant object as `ranking`, never as its own column, so a batch can carry a different ranking per chess player. The database caps it at 60 characters. Rows are numbered as they are added, a live count sits beside the Add button, and submitting an incomplete or empty list is refused in the browser and again by the database.

## The eleven groups

These replace specialisation. A batch belongs to exactly one, and the captain picks it. Stored value, then label:

| Value | Label |
| --- | --- |
| `bcom-tax-a-mcom` | B.Com Tax A & M.Com |
| `bcom-tax-b` | B.Com Tax B |
| `bcom-ca-msw` | B.Com CA & MSW |
| `bcom-fa-msc-evs` | B.Com FA & M.Sc EVS |
| `bcom-ba` | B.Com BA |
| `bsc-msc-psy` | B.Sc & M.Sc Psy |
| `bba-im-bsw` | BBA IM & BSW |
| `bba-ba-lsm` | BBA BA & LSM |
| `bca-msc-ai` | BCA + M.Sc AI |
| `bsc-ca-bcom-tt-gt` | B.Sc CA, B.Com TT & GT |
| `ba-ma-eng-bsc-eco` | BA, MA Eng & B.Sc Eco |

The list lives in two places: `AQUIL_GROUPS` in `js/config.js` and the `batch_group` CHECK constraint in `supabase/schema.sql`. `register.html` writes the options out, so an addition belongs in all three.

## Team form fields

| Field | `name` | Control | Required | Notes |
| --- | --- | --- | --- | --- |
| Event | `event` | select, five team events | yes | preset by `?event=`; changing it tops up the member rows to the new minimum |
| Team name | `team` | text | yes | |
| Captain | `captain` | text | yes | the team's contact; not counted as a player |
| Captain roll number | `captain_roll` | text | yes | |
| Class | `captain_class` | text | yes | typed in words, e.g. `B.Com Tax A` |
| Group | `team_group` | select, eleven groups | yes | the same combined groups as the batch form |
| Captain year | `captain_year` | select | yes | 1, 2, 3 |
| Captain's contact number | `phone` | tel | yes | one number per team |
| Members | `members` | generated rows, added and removed in the page | yes | each row is name, course, year, roll; sent as a jsonb array |
| Rules | `agree_rules` | checkbox | yes | |
| hidden | `_gotcha` | | | traps bots |

**A member row is one player.** `js/register.js` builds the rows, numbers them, and keeps a live count beside the Add button. Choosing an event tops the list up to that event's `minPlayers`. Removing rows is always allowed, but submitting below the minimum is refused in the browser and again by `team_entries_min_players` in Postgres.

**There is no email field on either form, on purpose.** Participants are contacted on the phone number, and the confirmation panel says no email is coming. Every submission is a row in Postgres, so nothing depends on an inbox.

## The design system

Built with the **Hallmark** skill, version 2.0.0 (https://github.com/nutlope/hallmark), then restyled to the 2026 sponsorship deck.

- **Theme:** sport, chosen by hand because Node was not available for the dealer script. The stamp records `deal: manual`.
- **Material:** indigo night (`#080d29`) with a fixed magenta-cyan-orange glow, cream text (`#fff4da`), gold hairlines (`#c9a65c`) and lime action (`#9ccb3b`). Albert Sans 800 carries display and body; JetBrains Mono carries numbers and times.
- **Surfaces:** two rule weights, no boxed cards, no shadows. Rows and tables are separated by hairlines; a 2px bar rule opens and closes a table.
- **Labels:** body face, one step smaller, sentence case, untracked. No eyebrows, no tracked capitals anywhere.
- **Motion:** state only. A row lifts one paper step on hover, a link grows a deep-volt underline. No reveals, no parallax, nothing looping.
- **Dark only.** There is one rendering. `color-scheme: dark` is declared on the root; there is no `data-mode` attribute, no light token block, no `prefers-color-scheme` block and no switch. `THEMES.md` records the old light palette and how to restore it.

The skill's floor is binding: tokens for every colour and font, `overflow-x: clip` on html and body, `:focus-visible` on every control, reduced-motion fallback, no invented metrics or quotes. The stamp on line 1 of the stylesheet records the theme, the deal, the critique line and any waivers. Keep it there.

## Decisions, and why

1. **Static HTML instead of a framework.** Seven pages of content. A build step would add Node and a deploy pipeline for no benefit and would make the site uneditable from a phone.
2. **Batch captains collect the individual entries.** One contact per batch, one list to reconcile, and the desk can check a whole group at once. The cost is that a captain can leave someone out, so `events.html` tells players to confirm their name with their captain.
3. **A participant row carries its own event.** One person, two sports, two rows. The alternative, a person row with an event array, made per-sport counts and CSV exports need array handling everywhere.
4. **The group replaces specialisation.** The fest sorts batches into eleven combined groups, not by course and specialisation. Two selects would have asked people to encode a mapping they do not think in.
5. **Team and batch stay separate tables.** A team entry has a squad and an event; a batch entry has a group and many events. Forcing both into one table would leave half the columns null and make the CHECK constraints unreadable.
6. **Supabase, not a form service and not a server of our own.** Formspree's free tier is 50 submissions a month. Supabase gives Postgres, row level security and an API on the free tier, and the browser talks to it directly, so there is no server to keep running.
7. **The publishable key is public.** It ships in `js/config.js`. Row level security limits anon to INSERT on the two entry tables and EXECUTE on the admin functions, so the worst a leaked key allows is a junk row, which the constraints reject.
8. **Reads go through one function.** `admin_entries(token)` is SECURITY DEFINER and validates the session itself. The tables never need a SELECT policy, so there is no way to enumerate entries with the public key.
9. **No email anywhere.** Confirmation is on screen; contact is by phone. It removes a provider, a key and a class of deliverability bugs.
10. **Light only.** The dark theme was a second rendering of every token, kept in step by hand. It was rarely used and doubled the review surface of every visual change, so it was removed rather than maintained.

## Data model

Supabase project `rbmmhasdshbgxhjmshdk`. `supabase/schema.sql` creates:

| Table | Holds |
| --- | --- |
| `batch_entries` | id, created_at, captain, captain_roll, batch_group, phone, participants jsonb, notes |
| `team_entries` | id, created_at, event, team, captain, captain_roll, captain_class, captain_year, team_group, phone, members jsonb, notes. `captain_course` stays for teams entered before 18 Nov 2026 |
| `score_entries` | id, created_at, updated_at, group_slug, event_slug, points, note. One row per scoring result; the public scoreboard sums by group |
| `admins` | username, password_hash (bcrypt via pgcrypto) |
| `admin_sessions` | token, username, created_at, expires_at (12 hours) |
| `login_attempts` | username, failures, locked_until (5 failures, 15 minute lockout) |

`participants` is an array of `{name, year, roll, event}`, where `year` is 1, 2 or 3, plus `ranking` on chess entries. Rows written before 18 Nov 2026 carry `class` instead; the validator and the console read either key. `members` is an array of `{name, course, year, roll}`. `batch_participants_valid()` checks every participant object; `team_entries_min_players` checks the squad size against the event.

Both forms post straight to Supabase's REST API. There is no server of our own: the browser sends JSON to `/rest/v1/batch_entries` or `/rest/v1/team_entries` with the publishable key. anon has INSERT but not SELECT, so the request must not ask for the row back: a `Prefer: return=representation` header would need SELECT and fail with 42501. `js/register.js` sends no Prefer header and treats 201 as success.

## Scoreboard

`scoreboard.html` is the public standings page. It lists all eleven groups,
ranked by total points, with ties sharing a rank. Until the first result is
posted every group shows zero and the rank column shows a dash. The home page
(`index.html#live-standings`) renders the same live list with a Refresh button
but no TV mode, then links to the full page.

- **Data.** `js/scoreboard.js` calls `public_scoreboard()`, a `SECURITY DEFINER`
  function that returns the scoring rows. The page aggregates them by group, so
  a group can have several rows in the same event. The table itself stays closed
  to anon; the function is the only public read.
- **Refresh.** The board reloads every 30 seconds while the tab is visible,
  pauses when hidden, and has a small manual Refresh button.
- **TV mode.** The button, or `?tv=1`, hides the masthead, hero and footer and
  gives the board the whole viewport. The eleven rows share the height equally,
  so the same page fills a landscape TV and a vertical 1080×1920 screen without
  scrolling. A small `SHC` mark sits to the left of `Heartian Hustle 3.0` at the
  top. The button also asks for fullscreen where the browser allows it; Esc
  leaves fullscreen but keeps TV mode until the button is pressed again.
- **Mobile.** The normal view is a three-column grid (rank, group, points) that
  wraps long group names and never scrolls sideways. TV mode is the only view
  that fills the height.

The table is `score_entries`: one row per scoring result, with `group_slug`,
`event_slug`, `points` and an optional `note`. Negative points are allowed, so a
no-show can be recorded. `points` is capped at ±1000. Scores are added, edited
and deleted in the admin console; the SQL editor is only the fallback if the
console is unavailable.

**The live project has the migration.** `supabase/scoreboard.sql` ran on
26 November 2026, so `score_entries`, `public_scoreboard()` and the three admin
functions all exist. Verified with the anon key: add, read, edit and delete
worked, and a direct anon insert into `score_entries` was refused. A fresh
project runs the same file once; if an older project already has the table, run
`supabase/scores-admin.sql` to add only the write functions.
`supabase/schema.sql` has everything for a first install, but it cannot alter an
existing database.

## Admin console

`admin.html` is unlisted: no page links to it and it is not in the sitemap. It is not security by obscurity either; the sign-in is checked in Postgres.

- **Sign in** with the username and password stored in `admins`. Five wrong attempts lock that username for 15 minutes. The session token lives in `sessionStorage` and expires after 12 hours.
- **Stats** across the top: batch entries, team entries, total, and a count for each active sport. Disabled events drop out of the sport picker and the stats, but their existing rows still appear in the unfiltered list. For an individual sport the count is how many batch entries entered it, so a batch with two chess players counts once; for a team sport it is how many teams.
- **Filters:** free-text search over names, rolls, phones, group and participant text; a sport picker; and an entry-kind switch (Batch or Team). Picking a sport that only one kind can enter switches the kind for you.
- **Table:** sortable columns, newest first. The Participants column prints one participant per line as name, roll, class, event. The Group column prints the group label, not the slug.
- **Delete:** every row has a Delete button. It asks for confirmation, then calls `admin_delete_entry()`, which checks the session token before deleting. Deleting is how a mistake gets fixed now, because the public form refuses a roll number that already has an entry.
- **Scores:** the section under the entries table adds a result (group, sport, points, optional note), edits it in place, or deletes it. Saves go through `admin_save_score()`, which validates the token and the point range; the public board picks the change up on its next refresh. The sport list includes the spot events, because they still earn points, but leaves out the two old unsplit slugs.
- **Download CSV** exports the current filter, UTF-8 with a BOM so Excel opens the en dashes and accents correctly. Participants are joined with a pipe so one row stays one row.

To seed or rotate the password, run the update statement at the bottom of `supabase/schema.sql`.

## Deploying

Editing files on `main` is the deploy: Pages rebuilds in about 30 seconds. To confirm:

    curl -s https://unnnii.github.io/aquil/ | head -20

If a page looks stale it is a cache, not a failed build; check the Pages build status in the repository settings first.

The Netlify mirror is not currently deploying. Its last successful deploy is
`112e1e29`; every deploy since `2497425d` has ended in `error`, including the
closure commit `2e8c5f8`. GitHub Pages is canonical. Check the Netlify dashboard
for the build error; until it is fixed or the mirror is disabled, the mirror
serves the old forms.

The scoreboard and scoring console have a database side too: run
`supabase/scoreboard.sql` once (or `supabase/scores-admin.sql` if the score
table is already there). A Pages deploy does not create tables.

### Working without a clone

The last two sessions edited the site **without a local checkout**: the GitHub
Contents API for a single file, the Git Data API (blob → tree → commit → ref) for
an atomic multi-file commit. There is no working tree, so there is nothing to
forget to push, and the commit is the deploy.

A fine-grained token for `unnnii/aquil` needs **Contents: read and write** and
**Metadata: read**. Keep it out of the repository: this site is public, and a
token pasted into a chat should be treated as exposed and rotated afterwards.
On the machine that did this work the token sat at `~/.config/gh-aquil/token`
(mode 600) with a small helper at `~/.config/gh-aquil/ghrepo.py`; neither is in
the repo, and another machine needs its own.

If you do clone, commit straight to `main`. Content edits do not go through pull
requests here.

## Testing a change

Registration is closed at the time of writing. To run steps 2 and 3, reopen the
switch and restore the database grant first (see Closing and reopening).

1. Open the live page at 360px and at desktop width. Nothing may scroll sideways.
2. Submit one batch entry with three participants in different events, and one team entry at the minimum. Both should show the confirmation panel.
3. Open `admin.html`, sign in, and check both rows, the per-sport counts, the sport filter and the CSV. Then add a score under **Scores**, edit its points, and delete it; each change should survive a Refresh.
4. Open `scoreboard.html` at 360px, desktop width, and a portrait 1080×1920 window. All eleven groups must be visible, the long group names must wrap, and nothing may scroll sideways.
5. Press TV mode (or open `scoreboard.html?tv=1`) and confirm the eleven rows fill the viewport without scrolling in both landscape and portrait.
6. With one row in `score_entries`, refresh the board and check the total, the rank and a tie.
7. Delete the test rows: `select id, captain from public.batch_entries;` then delete by id.
8. Confirm the entry tables are empty when handing over: `select count(*) from public.batch_entries; select count(*) from public.team_entries;`

## History

- **2026-11-27, registration closed.** `AQUIL_REGISTRATION.open` is `false`: both forms hide behind a closure notice, the submit guard refuses, and `site.js` stops honouring `?event=`. The event flags are unchanged. `supabase/registrations-closed.sql` is the database-side lock; `registrations-open.sql` reverses it. The README now carries the closure status, the exact SQL, the reopening steps and the audit findings.
- **2026-11-27, mirror stale.** Netlify's last successful deploy is `112e1e29`; deploys from `2497425d` onward are in `error`. GitHub Pages is canonical. The closure commit is `2e8c5f8`.
- **2026-11-26, home standings.** `index.html` now carries the live eleven-group
  list under `#live-standings`, with a small Refresh button and a link to the
  full scoreboard. No TV mode there. It loads `js/config.js` and
  `js/scoreboard.js` for the first time.
- **2026-11-26, scoreboard trim.** Dropped the hero's Groups, Competitions and
  Updated facts, shrank the Refresh and TV mode buttons, and added a small
  `SHC Heartian Hustle 3.0` lockup at the top left of TV mode. CSS stamp moved
  to `?v=20261126d`.
- **2026-11-26, scoreboard live.** The live database got `score_entries`,
  `public_scoreboard()` and the admin scoring functions, verified with a real
  anon-key round trip. In TV mode the column header now shares the rows'
  `8vw / 1fr / auto` grid, so Rank, Group and Points line up. CSS stamp moved to
  `?v=20261126c`.
- **2026-11-26, score entry.** The admin console now owns `score_entries`: a
  form under the entries table adds a result, Edit loads it back into the form,
  and Delete asks once. `admin_scores()`, `admin_save_score()` and
  `admin_delete_score()` are SECURITY DEFINER and check the same session token,
  so anon still has no table access. `supabase/scoreboard.sql` gained the same
  functions for a project that has not run it; `supabase/scores-admin.sql` is
  the add-on for one that has. Stamps moved to `?v=20261126b` for
  `css/style.css` and `js/admin.js`.
- **2026-11-26, scoreboard.** A new `scoreboard.html` ranks the eleven groups by
  total points, with tie handling, a 30-second refresh and a full-viewport TV
  mode for landscape and vertical screens. `js/scoreboard.js` reads
  `public_scoreboard()`; `supabase/scoreboard.sql` adds `score_entries` and the
  function to the live project. Admin add/edit is the next change. Docs: the
  stale light-theme paragraph was corrected to the deck palette, and
  `events.html` now counts five individual, one double and three group
  competitions instead of eight/three/five. `.btn` now resets the browser's
  native button styling, which also fixes the grey line buttons on the entry
  forms and in the admin console.
- **2026-11-25, chess ranking.** Choosing Chess on a participant row reveals a required **Chess ranking** box, stored as `ranking` inside the participant object. The console and CSV append it to the player's line. The validator caps it at 60 characters but does not require it, so a page cached before this change can still register for chess.
- **2026-11-23, points tables split too.** `index.html` and `events.html` now print Table Tennis (Boys), Table Tennis (Girls), Carroms (Boys) and Carroms (Girls) as four rows instead of two, with the same points on each pair. Badminton still prints once, because it did before this session.
- **2026-11-23, table tennis and carroms split by gender.** `table-tennis` became `table-tennis-boys` + `table-tennis-girls` (batch form) and `carroms` became `carroms-boys` + `carroms-girls` (team form gets two options). The old slugs stay in `js/config.js` as `disabled` entries labelled "(unsplit)", so rows collected earlier still read properly in the console and CSV. The live database was widened the same day and verified with a real anon-key insert on each new slug; a fresh install gets the same list from `supabase/schema.sql`.
- **2026-11-23, badminton girls reopens.** `closed` came off `badminton-girls`: the option is selectable again and the hint under the select now names only the boys' event. The `config.js` stamp moved to `?v=20261123a`; `register.js` is unchanged at `20261122b`.
- **2026-11-22, three events go spot-only.** Arm wrestling, throw-in and penalty shootout carry `spot: true` (with `disabled: true`, so no form offers them) and `register.html` opens with a "Spot registration only" notice naming the three and linking the rules page. The batch submit guard refuses a tampered row with "takes spot registration only". Script stamps moved to `?v=20261122b`.
- **2026-11-22, badminton stops taking entries.** Both badminton routes carry `closed: true`. The team form keeps the two options visible but disabled, labelled "entries closed", with a hint under the select, and a new submit guard refuses them even on a hand-edited or stale page. The `?event=` preset ignores closed slugs too.
- **2026-11-20, the team form says team captain.** "Captain", "Captain roll number", "Captain year" and "Captain's contact number" became "Team captain…". The prose still says "the captain", and the admin console's table headers are unchanged.
- **2026-11-20, dates moved in the rulebook.** Chess 25–26 November (was 25 & 27), carroms 25–26 (was 25 alone), arm wrestling 26–27 in the Main Lobby (was 25 & 27 in Room 301), football 26–27 unchanged at SH School Ground. Only the per-event panels changed; the arm-wrestling registration and weigh-in line still says 25 November in Room 414.

- **2026-11-19, display type follows the body.** Playfair Display read badly at phone sizes, so Albert Sans 800 carries the headings too, and the masthead Register button got its dark text back. Both themes, with the tag and the revert command, are written down in `THEMES.md`.
- **2026-11-19, the deck palette.** The site took its colours from the 2026 sponsorship deck: indigo night `#080d29` with a fixed magenta-cyan-orange glow, gold `#c9a65c` hairlines, cream `#fff4da` text, lime `#9ccb3b` for buttons and marks, and Playfair Display in place of Saira Condensed. Layout and components are unchanged; the whole theme is the `:root` token block plus one background rule. Reverting is `git revert` of `0319009`, `e214d43` and `cb36823`.
- **2026-11-19, the notes column left the console.** Notes is no longer a column in the batch or team table, and no longer in the CSV. The `notes` column stays in the database, so text collected earlier is not lost.
- **2026-11-19, stats wording.** The console counts batch entries per individual sport, not participants as this file claimed, so the line was corrected rather than the behaviour changed.
- **2026-11-19, spam, duplicates and delete.** The public form refuses a second entry for the same captain roll (batch) and a second entry for the same captain and event (team), both enforced by unique indexes. A trigger caps inserts at 120 per five minutes across both tables, adjustable in `public.entry_limits`, and raises code `P0004` so the form can say "too many entries" instead of "details were rejected". The console gained a Delete button on every row behind `admin_delete_entry()`, which is the supported way to fix a wrong entry: delete it, then the captain enters again. The rulebook no longer states closing dates.
- **2026-11-19, questions page removed.** The placeholder questions page is deleted and its link is gone from the nav and footer of every page; the nav is now Competitions, Rules, Programme, Register. The `.asks` styles it was built for were never used by the shipped placeholder, so they stay in the stylesheet with `.index`, both dead.
- **2026-11-18, the rulebook.** A new `rules.html` carries the fest's 2026 rulebook: the points table with the participation and no-show points, the fourteen general instructions, and a facts panel for each event with its rules, date, time and venue. Two faculty contacts close the page. It sits in the nav and footer of every page, the forms' "I have read the rules" link points at it, and `events.html` keeps just the points table. New CSS: `.rules`, `.rule-list`, `.event-meta`, `.points-note`.
- **2026-11-18, team class and group.** The team form dropped the captain course select for a class typed in words, and now asks for the eleven-group picker the batch form uses. New column `team_group`; `captain_course` is kept but no longer required, so earlier entries keep their value.
- **2026-11-18, the team captain is a contact.** The team form stopped counting the captain as a player: the member list tops up to `minPlayers` on its own and the error asks for that many players. `team_entries_min_players` now requires the same. The captain adds themselves as a member when they play. Existing entries are left alone by the `NOT VALID` constraint.
- **2026-11-18, no notes field.** The Anything else textarea came off both forms and out of both payloads. The `notes` column stays in the database so entries collected earlier keep their text, and the console still prints it.
- **2026-11-18, captain class and year.** The batch form now asks the captain for a class, typed in words, and a year. Participant rows call the column Year, which is what the select always stored, and send `year`; older rows keep `class`, which is still read everywhere.
- **2026-11-18, points table.** The index rows came off `index.html` and `events.html`; both pages now print the fest's points distribution for all nine events, disabled ones included. Entry is through the two form buttons.
- **2026-11-18, batch entry and light only.** Individual self-registration replaced by one form per batch: captain details, group, then a row per participant with name, class, roll and event. New `batch_entries` table with a jsonb participants array and a validator function; specialisation dropped. The admin console reads batch entries, counts participants per sport and prints one participant per line in the table and the CSV. The dark theme, its masthead switch, its token block and the pre-paint script were deleted; `color-scheme` is light.
- **2026-11-18, squads as member rows.** `team_entries.squad` replaced by a `members` jsonb array of `{name, course, year, roll}`; height and weight dropped everywhere; minimums changed to captain plus members.
- **2026-11-17, registration split by event type.** `register.html` took the individual events, `register-team.html` the team events.
- **2026-11-17, hardening.** Service_role key removed from the browser, reads moved behind `admin_entries()`, login lockout added.
- **2026-11-17, design pass.** Hallmark Sport theme, sloplint clean.
