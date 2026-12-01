# Roadmap

What is open, and ideas for later. Keep it current: move finished items to **Done** in
`docs/roadmap-archive.md` (newest first) in the same PR, and add new problems or ideas here rather
than only in chat. Live odds and stage status belong in `data/events/<id>/status.md`, not here.

## During PGL Major Singapore 2026 (Nov 24 - Dec 13)

### Model upgrades during the event

The plan for v0.2 (Stage 2), v0.3 and v0.4 (Stage 3 and the playoffs), with its evidence and
decisions, is in `docs/roadmap-archive.md` ("Finished plans"). Still in force: each upgrade is a new
version, built in its own rating set and scored alongside the official one; model changes go in
their own PRs; existing weights keep the 10% cap per stage (`docs/core/model-principles.md`, rule
7); a version runs in the playoffs only if it is in the config before Stage 3's last match ends (the
poller saves every version's round 1 snapshot when Stage 3 advances).

Open from v0.4:
- **Map-pick advantage.** Whether the team that picked a map wins it more often. Liquipedia gives
  the decider but not who picked; that needs each match's HLTV veto (interactive only).
- **Calibration.** Re-fit the sharpening factor at the Stage 2 review with every Stage 2 match; act
  (a capped sharpening) only if its 95% range excludes 1 and the series backtest does not disagree.
- **Veto too sure** (2026-11-30: top guesses claimed 39%, were right 20%). Flattening the whole veto
  did worse; test the specific causes on the replays before the playoffs: strength uncertainty for
  teams with little map data, the unplayed-map rule under 15 maps, a strength-only team's first
  ban, which team bans first.
- **Player form.** HLTV team or player ratings as a capped rating adjustment; new data, so last.

Next steps:
- Before the playoffs (Dec 2-9): the Bo5 veto check, the playoffs review, the playoff stage by date
  check (below), then the playoff bracket in the new style (UI PR).
- After the event: LPDB backtests (the user applies for access), real retuning, CT/T sides in the
  model, round markets; site and chore items under "After the event".

### Project review (2026-12-01)

A full review of the repo, git flow, CI, hooks, skills and docs. The four urgent items were done on
2026-12-01 (#108-#111), and on the same day, at the user's request, the rest: git settings and
merging (#113-#115), future events (#117-#119), docs and token cost (#120, #121, #125, this
archive) and code (#122, #124). What they did is in `docs/roadmap-archive.md`. Left open:

**Still to check live**
- **First automatic stage tag.** The poller has set no stage tag yet. When Stage 2 advances (Dec 1,
  after its last match), check that `stage3-start` is on the commit that added `stage-3-r1.json`
  and that every model version's Stage 3 round 1 snapshot (including `alongside/`) was saved; the
  same for `playoffs-start` when Stage 3 advances. The guard (`guard.yml`) ran green on its first
  push to main; the poller's own guard has not refused anything live yet. The poller code that sets
  the tag changed on 2026-12-01 (#118, event prefix; Singapore keeps plain names, tested end to end),
  as did how it picks the event (#117).

**Git and merging**
- **Required checks on pull requests (after the event, user 2026-12-01).** "Merges only with the
  check green" is still a habit. A ruleset requiring `check` and `history` would also refuse the
  poller's direct pushes: GitHub does not accept GitHub Actions as a bypass actor on a personal
  repository (tested 2026-12-01). After the final: give the poller a deploy key of its own (write
  access; deploy keys can bypass), push with it from `poll.yml` (together with the Actions upgrade
  under "After the event"), test it on a throwaway ruleset, then add the ruleset (bypass: admin
  role, deploy keys, the Claude app). Not mid-event: it swaps the poller's push credential.

**Docs and token cost**
- **Memory and docs disagree.** Memory still describes market odds from OddsPortal by hand while
  `CLAUDE.md` describes CSGOEmpire through `log-odds`; one memory file name says v0.3 but holds the
  v0.4 status. Consolidate memory (the user's memory folder, not the repo: on the user's OK); plans
  belong here, not in memory.

**Code**
- **`scripts/lib/log-results.ts` in unit tests.** 16% of its lines run in unit tests (the bracket
  placement); the rest runs only in the end-to-end flow checks, which start a subprocess in a copy
  of the repo that the coverage report does not count. Covering more needs its file access passed
  in (a repo root other than this checkout): after the event, not while it is live code.
- **Large components.** `PickemPage.tsx` (about 640 lines), `SwissBracket.tsx` (about 520) and
  `MarketOddsPage.tsx` (about 440). Split Pick'Em during its planned fix (UI: options first, then
  the `ui-review` skill); the other two only when they are next changed.

**Model and research**
- **Request LPDB access now.** Real tuning needs backtests on past Majors (see "Backtests on past
  Majors"); access takes time to be granted, so ask before the event ends.

**Automation**
- **The playoffs review routine has connectors it does not need.** Created 2026-12-01 ("CS2 lab:
  Playoffs review", Dec 14), it got the account's Google Calendar, Claude Docs and Claude Code
  Remote connectors by default; the Stage 1-3 review routines have none. Remove them (routine
  setting, the user's OK first).

### Other open items

- **Series-level backtest; VRS gap on maps (found 2026-11-29).** The map backtest
  (`scripts/backtest.ts`) says the VRS gap is too steep for single maps between top teams and that
  three months of map offsets add noise; the Major replays say the opposite for whole series (a
  flatter gap scored Stage 2 at 0.225 against 0.193). Group the history's maps into series, simulate
  each with the veto, and score that before changing `perVrsPoint` or `shrinkMaps` (both capped at
  10% per stage; a bigger step needs the backtest and a `core/*` decision).
- **Methodology page reads the latest params.** It shows `params.json` (0.4.0, Stage 3's model
  since 2026-11-29) but does not yet describe the rating build (match histories, form, margins):
  add it (UI PR), and make the page read the current stage's version when they differ.
- **Bo5 final veto.** The Bo5 final is Valve's rule for all Majors; its veto order is not published.
  `veto.bo5` copies PGL's Cluj-Napoca 2026 grand final and is marked `unverified`.
  If PGL publishes the Singapore procedure before Dec 13, replace it and drop the flag
  (`docs/rules.md`).
- **Status bar for a late stage (found 2026-12-01).** For a stage past its dates (+1 day) but not
  finished, `site/src/lib/freshness.ts` says "Waiting: Stage finished. Results are final." That is
  wrong while results are missing, and it hides the poller's "polled after its dates" message (shown
  only for errors). Say that results are still coming in, with the message (UI wording: options
  first).
- **Playoff stage by date.** The poller picks the playoff stage by its dates (Dec 9-14), tested over
  the real calendar since 2026-12-01 (`scripts/lib/pick-stage.test.ts`); still check the first live
  poll after Stage 3 advances.
- **Market odds by hand.** OddsPapi lists no PGL Singapore fixtures after round 1 (its round 1 ones
  are marked cancelled, checked 2026-11-24), so the poller adds nothing. Each round's odds are read
  from OddsPortal in the Browser pane after the round (`docs/sources.md`), in a session after each
  round. Free automatic sources checked on 2026-11-24, none usable:
  [Kalshi](https://kalshi-public-docs.s3.amazonaws.com/Kalshi-Developer-Agreement.pdf) has a market
  for every game of this Major and a public API, but its Developer Agreement (v1.1, §3) limits the
  API to a member's own trading and forbids storing, sharing or benchmarking with its data;
  [OddiWire](https://oddiwire.com/docs.html) (free 100 calls/day) is one odds supplier's prices, drops
  a match once it finishes, and its terms do not say whether the prices may be shown; the
  [mwasoft CS2 API](https://www.producthunt.com/products/cs2-real-time-odds-api-by-mwasoft) gives its
  own model's odds, not a market. CSGOEmpire (the Market odds page) cannot be automated either:
  its terms forbid bots and scripts.
- **`status.md` lags after a model change.** The poller rewrites `status.md` on every poll but only
  commits it with new results, so a merged change to predictions (e.g. the little-data confidence fix
  on 2026-11-24) or a reordered draw shows up there only after the next result. Commit it on its own
  when the match lines or confidence change (not on simulation noise), or regenerate it in the PR.

- **Map guesses (user, 2026-11-24).** The veto in `engine/veto.ts` picks the likely map for every
  match, but the site does not show it since the team panel's "Why" was removed, and nothing scores
  it. Stage 1 rounds 1-2 by hand: right map in 2 of 10 matches (chance about 1 in 7). Known cause: a
  map a team never played (Cache) gets offset 0 unless the team has 15+ maps, so the simulated veto
  leaves it in and it often ends up as the guess, while real teams ban it. Options: show per-map
  chances from the simulation, score map guesses on the Track record page, treat an unplayed map as
  a likely ban at smaller samples (changes predictions: ask first). v0.2 (habits) fixed the cause
  from Stage 2; from 2026-11-27 snapshots save each match's map chances for scoring.
  Related, found 2026-11-24: in Bo1 the reason "HEROIC +32 rating on average" (round 3 vs M80) sat
  next to a 49% chance. Not a bug: HEROIC's edge is on Ancient, Inferno and Nuke (62-64%), M80 bans
  those, HEROIC bans its weak maps, and the expected decider Mirage is 50/50. The average over all
  seven maps misleads in a Bo1; the reason could name the likely map's chance first. The bans rest
  on small samples (e.g. HEROIC 3-4 on Mirage, M80 1-4 on Inferno).
- **Underdogs above the market.** In Stage 1 rounds 1-3 the model gave the underdog more than the
  bookmaker in most matches (Market odds page). Either the market is wrong or the model pulls toward
  50% too much (rating uncertainty, the flat VRS prior). Check after Stage 1 on the Track record
  calibration table and the Market odds record; any change goes through `review-stage` (capped).
- **Cold-start penalty (Stage 1 review, decided for v0.3).** Little tier-1 data only widens a team's
  uncertainty; it never lowers its rating. In practice such teams are usually weaker than their VRS
  points say (points won against weak regional teams, no wins against top teams, first Major), and
  the market prices that in: GOSH vs Chinggis Warriors (R3) was 62% model vs 82% market. Evidence so
  far points both ways (Chinggis 0-2, FlyQuest 2-0). After Stage 1 compare the little-data teams'
  predicted and actual results (Chinggis, FlyQuest; DENDELE and Lynn Vision as a check). If they
  clearly underperformed, add a capped rating penalty for cold-start teams in v0.3 (Stage 3). It
  cannot go into Stage 2: its round 1 prediction is saved the moment Stage 1 ends, and changing it
  mid-stage would mix two models in the record.
- **Market pick rule: review again after Stage 2.** Stage 2 keeps the Stage 1 rule (+5 pp, skip
  little data; decided with the user 2026-11-27). Stage 1 had only 16 picks, so check again with
  Stage 2 added (about 30 more): the thresholds (3/5/8/10 pp), Bo1 against Bo3 (Stage 1: Bo1 7-4,
  Bo3 1-4), and Low or coin-flip picks against the rest (Stage 1: 4-5 against 4-3). A new rule
  starts with a new stage; set it in that stage's `marketRule` before its first odds.
  - **Per-confidence split on the Market odds page**, so the record shows which kinds of picks work.
- **Bet slips: later steps.** Built 2026-11-27 (`docs/roadmap-archive.md`). Open: review the safer/riskier split
  after Stage 2 (Stage 1 replay at margin-free odds: safer 2-1, riskier 0-5, extra 1-0, so riskier
  slips of 2-4 underdogs rarely land); per-slip notes on why a pick was left out.
- **Fix the Pick'Em page (user, 2026-11-24).** It works oddly: picks don't lock, and the flow doesn't
  make sense. Go through it with the user first to list what should lock when (e.g. after a stage
  starts) and what feels wrong, then fix. Postponed by the user on 2026-11-27 (a bigger job; no date
  set).
- **Pick'Em history of experts (user, 2026-11-23; start Nov 24).** A tab with past Major Pick'Em
  picks by content creators, casters and players, scored against the real results and against random
  picks, to test the hunch that "by the book" picks do no better than chance. Needs dated, sourced
  pick lists; the scoring can reuse `engine/pickem.ts`.
- **Pick'Em picks on every device.** Picks live in one browser. When the site goes live, decide
  whether to keep that or save them somewhere shared.

- **Stage page layout revisit.** The Stage 1 page feels complex: too much information at once, hard to
  read at a glance. Simplify after core features are settled (user, 2026-11-23). Ideas parked until
  then: per-match market % on the Track record rows (the data is already in `benchmarks.json`).
  First and second passes done 2026-11-24 (`docs/roadmap-archive.md`); the `ui-review` skill checks the rest.
- **Playoff bracket in the new bracket style.** The Swiss bracket now uses group panels, short names
  with 20 px logos and fixed arrows; the playoff bracket's match boxes still use the older look.
  Bring them in line when the playoffs page is next touched. Its "Simulating changes…" text still
  sits in the header subtitle and pushes the page down while it shows; give it a reserved spot
  above the bracket like the stage page (`SimStatus` `reserve`).
- **Visual regression screenshots.** CI could compare each page's screenshots with the last approved
  set and flag any change for a look. Needs fixed test data first (live data changes every round),
  e.g. a frozen copy of one finished event.
- **Nemiga's logo is marked temporary.** Liquipedia's team template uses
  `Nemiga Gaming 2020 temporary.png`. Re-run `research/team-logos.ts` before each event; it picks up
  a new file once Liquipedia changes the template.
- **Short names by date.** `research/short-names.ts` reads the undated team template, so GOSH and
  THE ONE got their `shortName` by hand. Dating the template for renamed teams (as `team-logos.ts`
  does) would set it automatically.

## After the event

- **Backtests on past Majors.** Parameter changes are capped at 10% per stage until backtests exist.
  Bracket fixtures for Austin 2025 and Cologne 2026 are in `engine/playoffs/fixtures/`; full backtests
  need historical match data, ideally through Liquipedia's LPDB API (access has to be requested).
- **Placeholder pages.** Team, matchup and odds over time (`docs/core/design.md`).
- **Hosting.** The site is a static build and runs locally only. The repo is public, so GitHub Pages
  is an option.
- **Next event.** The `new-event` skill sets it up (`.claude/skills/new-event/SKILL.md`).
- **Round markets (idea, 2026-11-24).** Price round handicaps and total rounds: turn a map chance
  into a per-round win rate and simulate MR12 with overtime. Rough (ignores pistol rounds, economy and
  CT/T sides), so it needs real round scores to check before it is shown.
- **Small chores.** Bo1 vs Bo3 splits in the team notes are "not collected yet".
- **GitHub Actions versions.** The poll and check workflows use `actions/checkout@v4`,
  `setup-node@v4` and `upload-artifact@v4`, which GitHub already forces from Node 20 onto Node 24
  (warning in every run). v7 is out; upgrade after the event, not mid-event (the poller pushes with
  the checkout's credentials), together with the poller's deploy key ("Required checks on pull
  requests", above).
