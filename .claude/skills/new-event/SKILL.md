---
name: new-event
description: Set up a new CS2 event (the next Major) end to end - config and teams from sources, team research by script, ratings, the poller's months, the first snapshot, docs and routines. Run only when the user asks to add, prepare or set up an event, never on your own initiative.
model: sonnet
effort: high
---

# new-event

**`docs/event-blueprint.md` says what happens when, for every event: calendar, lineup table, missing
information, start check, routine prompts. Follow it; never ask the user for sizes, timing or a go.**

Input: the event's name (and Liquipedia page if known). Formats live in config, never in code
(`CLAUDE.md`); every value carries a source and a date (`docs/core/data.md`). Verify every fact live:
rosters, dates and formats change, and memory is not a source.

Prepare the event as a draft: the same files in `data/drafts/<id>/` (not shown, not polled) while
`announced.json` keeps it on the site as upcoming. `node scripts/rehearse-event.ts <id>` tries it out on a
copy; `--play <folder>` lets you look at its pages before, during and after. Put the list that seeds it in
the config (`seedingList`): the event check seeds it once Valve publishes that list (by hand:
`node scripts/seed-event.ts <id> <YYYY_MM_DD>`). When its start check passes,
`node scripts/start-event.ts <id>` does steps 2.4, 2.5 and 3.1 below and moves it to `data/events/`.

Work in your own worktree. Data commits go to main after `npm run validate`; any code or docs change
(`poll.yml` months, `docs/rules.md`, `CLAUDE.md`, routines) goes through one PR.

## 1. Rules and config

1. Read the organizer's and Valve's rules for the event (Valve's Major rulebook, the organizer's
   announcement, the Liquipedia event page through the API). Write what changed against the last event
   into `docs/rules.md` with sources: stages and dates, Swiss rules (wins to advance, Bo1/Bo3 per
   match), pairing and seeding, veto order per format, the Bo5 final, the map pool.
2. Create `data/events/<id>/config.json` (schema `data/schemas/event-config.ts`), copying the shape of
   the previous event's config: `id`, `name`, `organizer`, `timezone`, `mapPool` (+ `mapPoolSource`),
   `veto` (`bo1`, `bo3`, `bo5`), and one entry per stage (`start`/`end` in UTC dates, `teamCount`,
   `format`, `initialPairing`, `pairingRules`, `rounds`, `liquipediaPage`, `advanceTo`, `model`,
   `source`). Leave out `stageTagPrefix` and `matchIdPrefix`: only PGL Singapore sets them, new events
   get `<event-id>/stage1-start` tags and `<event-id>/...` match ids. `model` names a version with a
   rating set of its own (`docs/model.md`, "One event per rating set"): a new one comes first, by PR, with
   `ratingStart.carryFrom` set to the last event's rating set (never copied unchanged). Leave out
   `marketOdds` (the poller finds the event on OddsPapi and adds it), give every stage a
   `marketRule` (without one no odds are read), and add `pickem` only with a source.
   Also the site's details (`data/schemas/event-details.ts`): `location`, `tier` and
   `prizePoolUsd` from the Liquipedia infobox (`city`, `country`, `venue`, `liquipediatier`,
   `publishertier`, `prizepoolusd`) with `detailsSource`, and `look`: a colour not used by another
   event and never the live red, a short `mark` ("BLAST Malta"), and a `banner` once its art is made
   (`docs/art.md`, `node scripts/art-webp.ts`); without one the site draws a plain banner.
   An event announced before its field and stages are known starts as `announced.json` instead
   (schema `AnnouncedEvent`: dates, location, tier, prize pool if announced, team count, format
   summary per stage (teams, groups, Bo, where each place goes, dates when known), map pool if
   known, known teams with how they qualified, qualifier slots, sources). It
   shows on the site as upcoming; grow it into `config.json` here and delete `announced.json`
   (`npm run validate` refuses a folder with both).
3. Create `data/events/<id>/teams.json`: participants with `entryStage`, `stageSeed` and `vrsPoints`
   from the Liquipedia stage pages and Valve's VRS. New teams also go into `data/teams/registry.json`
   (id, names, `vrsName`, `liquipedia`).
4. `npm run validate`.

## 2. Team data (scripts, no tokens spent on copying)

Run in this order (Liquipedia: the API only, 1 request / 2 s, `.env` for the contact):

1. `node --env-file-if-exists=.env scripts/research/liquipedia-rosters.ts <event>`
2. `node --env-file-if-exists=.env scripts/research/short-names.ts <event>`
3. `node --env-file-if-exists=.env scripts/research/team-logos.ts <event>`
4. `node scripts/research/vrs-form.ts <event> <YYYY_MM_DD>` (latest standings date in Valve's repo)
5. `node scripts/research/team-files.ts <event>` (lean notes for teams without one; never overwrites)
6. HLTV map stats, pick and ban shares and match histories: interactive only, in Claude in Chrome, as
   the `research-team` skill describes (step 2). Ask the user before starting: it is long. Each
   data window gets a folder of its own; the model version names the window it reads (`ratingBuild.window`,
   `veto.habits.window`), so a new window needs a new version.
7. `research-team` for news and team notes, at most 4 `team-researcher` subagents at once. Lineup
   adjustments come from the event check: `node --env-file-if-exists=.env scripts/event-check.ts <event>`.

## 3. Ratings, poller and first snapshot

1. `node scripts/build-ratings.ts <event>` (every rating set the config's stages name), then
   `npm run validate`.
2. Poller months: `npm run check` fails (`scripts/lib/event-window.test.ts`) when the event's window
   (3 days before its first stage to 1 day after its last) touches a month missing from the cron in
   `.github/workflows/poll.yml`. Add the months there (PR). The poller then picks the event by date;
   check with `node scripts/event-window.ts` (no id) on a day inside the window.
3. `node scripts/simulate.ts <event> <first stage>` prints the odds. The poller saves round 1's prediction
   from 20:00 UTC the day before the event, once the Liquipedia page lists round 1 and it matches our seeds, and
   tags every stage's start. Only without the poller: `node scripts/snapshot.ts <event>
   <first stage> --engine-draw`, after comparing round 1 with the page yourself.

## 4. Docs and routines (one PR)

- `CLAUDE.md`: the "Current event" line. `README.md`: anything event-specific it says.
  `docs/roadmap.md`: the event's limitations, a section for the event; move the last event's open
  items to the topic they belong to, or to Done in `docs/roadmap-archive.md`.
- Cloud routines: the prompts and dates in `docs/event-blueprint.md`, "Routine prompts" (plus the stage
  reviews, `docs/automation.md`, section 2). Create them with the `schedule` skill and tell the user.
- Market odds: the poller reads them before every round (`docs/sources.md`, "Bookmaker odds"); nothing to
  set up. Only one event a month fits the free plan easily: with two, work out the requests first.

Report in a few lines: what was set up, what is still missing (e.g. HLTV stats not read yet), and the
PR link.
