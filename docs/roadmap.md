# Roadmap

What is open, and ideas for later. Keep it current: move finished items to **Done** in
`docs/roadmap-archive.md` (newest first) in the same PR, and add new problems or ideas here rather
than only in chat. Live odds and stage status belong in `data/events/<id>/status.md`, not here.

## Next up: visual upgrade (from the chat of 2026-12-09)

Start here when the user asks what to do next. In this order: 1 and 2 can run during the event
(they touch only the private design canvas, never the site); 3 and 4 after the final (Dec 13).
Background and the plan: "Multi-event site" and "Season timeline" under "After the event".

1. **Art test with local image generation (mflux).** Setup done 2026-12-10: mflux 0.24.0 with
   FLUX.2 klein 4B (8-bit, 8.6 GB, Apache 2.0), about 10 s per banner. Tool, model, setup, the
   working command and the rules: `docs/art.md`.
   - Why: art drawn in code is only shapes, lines and gradients; banners with real atmosphere need
     an image model. Gemini's API showed no free image quota on 2026-12-09; the Gemini app is free
     but by hand only.
   - Done: a first Singapore banner (mood right, skyline generic) and a CS-themed batch (results
     in `docs/art.md`, "Tests").
   - Tried in mockup "A2" (canvas, 2026-12-10, user's verdict): untouched images behind the hero
     with only a dark layer and grain work; filters (duotone, halftone, dither, scanlines) look
     bad and are dropped. The operator silhouette looks really good; the arena is good but the
     garbled letters on its stage screens give it away. Paused there ("fine for now").
   - Done 2026-12-11 (user's comment on the canvas): a city banner on each "Upcoming" card
     (Malta, Bucharest, Kraków, Singapore; `docs/art.md`, "Tests"), and the cards name the event
     in full ("PGL Bucharest", "IEM Kraków") instead of short marks ("BUC", "KRK"). Same rules
     for later events: no logos, no text, no Valve agents or maps; one prompt template and a
     fixed seed per event; prompt, seed and model kept with each image.
2. **Mock up the other pages in the A2 style** on the canvas, in batches. The user comments on each
   batch (strictly, small details too); all fixes go in one pass, then the next batch. Paused
   2026-12-10 after batch 1; continue here.
   - Rules (user, 2026-12-10): a mockup keeps every section and feature of today's page (arrows,
     connectors, bracket shape, tables, panels) and changes only the look. Anything new carries a
     yellow "New" tag and is listed as a proposal, never slipped in. Real data only; an example
     state (like a finished event) says so on the artboard and leaves unknowns as [placeholders].
   - **Batch 1, inside an event: done and confirmed by the user (2026-12-11).**
     Canvas row "Batch 1": event overview live (`EvOverview`), the same event finished
     (`EvOverviewDone`), stage page (`EvStage`), playoffs (`EvPlayoffs`). Decided:
     - Event banner with the operator image; tabs Overview, Stage 1-3, Playoffs, Pick'Em, Market
       odds, Accuracy. Live is red; Finished is green (banner badge and stage labels).
     - Overview: four stage boxes with the logos of the teams that advanced (no team counts, no
       map pool); next matches with kickoff times, no likely maps; title odds (kept for now, the
       user is unsure); "Model's predictions" (59 of 99 won by the favourite, one square per
       match). Dropped: title race chart, Brier numbers, a "road so far" timeline, a calmer
       "Up next" variant.
     - Finished overview: champion block with the title odds we gave them; final standings as a
       podium (2nd, 1st, 3rd, 4th) with 5th-8th as four tiles; stage boxes; model's predictions.
     - Stage page: today's sections in the new look (bracket with win/loss arrows, the locked odds
       table with changes, the team panel). Approved as is.
     - Playoffs: only the dates under the title; a real bracket with connectors; probabilities table.
     - Times: in the visitor's own time zone, with one "(UTC+2)"-style label.
   - **Batch 2, event tools: done (2026-12-11).** Canvas row "Batch 2". Decided:
     - Pick'Em (`EvPickem`): skipped (today's page is bad and gets its own rework, "Fix the
       Pick'Em page" below). Its tab shows only a "Work in progress" tag and the heading
       "Pick'Em is being rebuilt" between warning-tape stripes; no text, no buttons.
     - Market odds (`EvMarket`): today's sections in the new look, approved as is. Proposal on it:
       a "What a pick is" box (value pick, often the underdog, not a tip on who wins).
     - Accuracy (`EvAccuracyB`): today's Track record page was too much to read, so it is a
       remake (option B, chosen over a simpler version of today's page). A big "favourite won
       60 / 101", the model's score against the bookmakers and a coin flip, every match as a
       coloured square in one row per stage (won, lost close, upset, to play), "Were the
       percentages honest?" by the favourite's chance, and the biggest surprises. A stage row
       opens its matches round by round (drawn and approved, `AccStageOpen`); today's per-match tables, the old
       versions and the advance odds live there.
   - **Batch 3, site-wide: done and confirmed by the user (2026-12-11).** Canvas row "Batch 3".
     Decided over two rounds of comments:
     - Teams (`Teams`): a general page, not tied to one event (the first version was too much
       about Singapore, looked like a spreadsheet, and its rating bar said little). The top 3 as
       large cards, then every team as a card with a faint oversized logo behind it: rank and
       move since a date, the last 5 matches as W/L squares, best map (green) and worst map
       (red), the latest event and how far the team got (red dot: playing now). Search, "Top 10"
       and "Playing now" filters. Rating, form and latest event come from every event we follow.
     - One team (`TeamFuria`): opens as a panel over the dimmed team list, with "All teams",
       "Team 1 of 32", previous / next team and close. Inside: rating, form, title odds, one
       block per event (this event's road as match cards), map strength, rating over the event,
       lineup, form before the event.
     - Track record (`TrackRecord`): headline numbers (favourite won, Brier, against the
       bookmakers), one card per event, then model versions on the same matches and
       calibration. The event card has the numbers on the left and one line of squares per
       stage on the right, all on one scale, with gaps between rounds (chosen over the stages
       side by side). Playoff rounds not played yet show as empty boxes, so the whole bracket
       is visible; the bracket size comes from the event config. Backtests not run show
       [placeholders].
     - Methodology (`Methodology`): today's content in the new look, plus an "In use now" block
       (version, when the ratings last updated, simulation runs, map data window, versions
       scored alongside) and an "In use" tag on the versions timeline.
     - Accuracy (`EvAccuracyB`, batch 2) got the same empty playoff boxes.
   - **Open points, all decided** (user answers 2026-12-11; canvas row "Open points", drawn Dec 11):
     - Home hero: the operator image (decided). Its dark layer and grain stay on the home hero;
       the upcoming-event page gets its own banner. Picked (Dec 11): B, the event's photo across
       the whole banner in its own colours, no grain, a short fade only behind the text, tabs on
       a plain strip below (`UpBannerB`). Not chosen: A, a plain block in the event colour
       (`UpBannerA`).
     - Track record graphs ("Do new model versions help?" had overlapping dots and a ring that
       was hard to see; "Were the percentages honest?" too). Picked (Dec 11): B, one bar per
       version on a common scale with a coin-flip line, and two dots per row for said vs won
       (`TrackRecordB`); Accuracy's "Were the percentages honest?" uses the same dots. Not
       chosen: A, plain tables (`TrackRecordA`).
     - Detail views approved as drawn (Dec 11): an Accuracy stage row opened (`AccStageOpen`,
       Stage 3: score and market, every version on the same matches, who we expected to reach
       the playoffs, then each round's matches as small cards with the chance, maps won and the
       older versions' chance) and a Track record event row opened (`TrackEventOpen`: one line
       per stage with favourites won, our error, the market's, who-goes-through error, the
       official version, and a link to the event's Accuracy page).
     - Event names: the organiser's own name. BLAST's page calls the January event "BLAST
       Premier Bounty S1 2027" (blast.tv, read Dec 11); "Winter 2027" is Liquipedia's label and
       stays only as the page we read the data from. BLAST's page also says Jan 11-24 where
       Liquipedia says Jan 14-24; the build takes the dates with their source.
     - The Market odds "What a pick is" box: fine for now (user); maybe a small upgrade with
       "Market odds page: wording", under "After the event". (Overview title odds: settled
       2026-12-11, see the plan.)
     - Teams has no "next event" per team: who plays an upcoming event is not in our data.
     - Canvas data is a snapshot of 2026-12-11; artboards differ by a result or two.
     - Phone views are hard to judge on the canvas (user, 2026-12-11): the feel of the phone
       experience needs a real phone size, e.g. the built pages in the iOS Simulator, perhaps
       side by side with the desktop page. Later: during the build (step 4), not in the mockups.
   - **Batch 4, an upcoming event and phone views: done and confirmed by the user (2026-12-11,
     "looks good as is").** Canvas row "Batch 4" (8 artboards):
     - Upcoming event (`EvUpcoming`, phone `PhUpcoming`): BLAST Premier Bounty S1 2027, from
       Liquipedia (`BLAST/Bounty/2027/Winter`, rev 3476144, read Dec 11); the name is BLAST's
       own (see "Open points, all decided"). Not all unknown: 12 of 16 teams are already invited by VRS ranking; 4 come from
       qualifiers (Europe and South America on Jan 1-3; North America and Asia without dates).
       Banner with the Malta image and an "Upcoming" badge, a countdown in days, a to-scale
       "Before it starts" timeline with the unannounced steps as [TBA] chips, 16 team slots (our
       rank and latest event for the 10 we rate; 1w Team and HOTU "not rated yet"; dashed
       qualifier slots), the format drawn (4 GSL groups, where each place goes, a 12-team
       playoff bracket, map pool) and an empty Predictions box. Event tabs that cannot work yet
       are greyed. A Tweak shows the same page with no teams known. All of it is new (tagged).
     - Phones (390 px): home (`PhHome`), event overview (`PhOverview`), stage page (`PhStage`),
       Accuracy (`PhAccuracy`), Teams (`PhTeams`), one team (`PhTeamPanel`). Same sections as
       the approved desktop pages, stacked; a menu button for the main nav; event tabs scroll
       sideways; the stage bracket shows one round at a time (round buttons 1-5) with "winners
       to / losers to" under each group; wide tables scroll inside their box; the stage team
       panel is a bottom sheet; a team from Teams opens full screen; Teams shows 12 teams and
       "Show all 32".
   - **Canvas cleanup and missing boards (2026-12-12).** The canvas is now one row per page in
     click order with a Map board on top; 25 old boards moved to an Archive row. New boards for
     what was missing: the switcher and the phone menu opened, the footer, Not found, All events,
     a backtest event, a live stage page and live playoffs with a what-if; the stage team panel
     links to the full team page. In the plan (`docs/visual-upgrade-plan.md`).
3. **Handoff plan: written 2026-12-11,** `docs/visual-upgrade-plan.md`. The look, every page,
   routes, config and data, where the art lives, 14 build phases (one PR each) and what "done"
   means. Light theme: kept, drawn and confirmed (2026-12-11): a softer "soft" tone (today's light
   theme is too bright) with the banners kept dark; canvas row "Light theme". Title odds on the
   overview: redesigned as "Who wins the Major?" (three cards and a 2x2 box), chosen 2026-12-11.
4. **After Dec 13: build it** from the handoff on one long-running branch, `feat/a2-site`
   (started 2026-12-13): each phase is a PR into that branch, main is merged into it regularly,
   the branch preview on port 5174 shows it, and main gets one merge at the switch, when the user
   decides. Done there (all 2026-12-13): phase 0 (`docs/core/design.md` for A2), phase 1
   (tokens, self-hosted fonts, grain) and phase 2 (event details, announced events, status from
   dates, per-event loading, banner art), phase 3 (event URLs, redirects from old links) and
   phase 4 (header, event switcher, phone menu, footer, Not found, event banner), phase 5 (home
   page, All events) and phase 6 (event overview live, finished and backtest; upcoming-event
   page), phase 7 (Stage and Playoffs pages, what-ifs, phone brackets and team sheet; open
   questions at the end of the plan), phase 8 (Market odds, the Pick'Em banner) and phase 9
   (the Accuracy tab) and phase 10 (Teams and the team panel), phase 11 (site-wide Track record
   and Methodology). Phase 12, the phone pass (2026-12-14). Next: the wrap-up;
   `npm run ui-audit` and the `ui-reviewer` agent per phase.
   - Idea (phase 6): the overview's "Who wins" reads the latest snapshot, so during a round it
     lags the Playoffs page's live simulation by the matches played since (the page dates it and
     drops teams knocked out). Running the same simulation there would match the Playoffs page;
     worth it only if the lag bothers during the next live event.

Decided so far: direction is mockup "A" toned down ("A2"; the first "A" tried too hard), the
season timeline from mockup "B" is kept for later, and nothing changes on the live site during the
Major. The `frontend-design` plugin (Anthropic) is optional: written design guidance only, it
cannot make images; not installed as of 2026-12-09.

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
- **Player form.** HLTV team or player ratings as a capped rating adjustment; new data, so last.

Ideas from a review of cs2pickems.com (user, 2026-12-02; a friend's Pick'Em simulator that fits
ratings to Pinnacle closing prices). Two were built and tested on 2026-12-02 (branch
`feat/model-v0.5-day-form`, engine options off by default) and did not earn a version:
- **Day form per series: no.** One form draw shared by all maps of a series flattens a Bo3
  favourite (65% per map: 71.8% independent, 68.0% at 0.75 logit, their fitted value). Replayed
  over all 68 Major matches, v0.4.0 is already flatter than Pinnacle's closing line (mean
  |p − 0.5| 2.6 pp below the market's; Bo3s 3.5 pp), and every size made it worse on results and
  against the market (Brier 0.2251 → 0.2255-0.2272; divergence from the market 0.0128 →
  0.0129-0.0147). Their ratings are fitted with day form built in; ours are not, so adding it on
  top only flattens more. Revisit only inside a joint refit (next item). The history series
  backtest favours any flattening (the model scores worse than 50/50 there), so it cannot judge this.
- **Strength draws per batch: no evidence.** Match odds unchanged by design; advance odds move by
  at most 1.4 pp. Pre-round team odds of Stages 1-2 (32 teams) scored within noise either way.
- **Closing lines as the tuning target.** Fit `perVrsPoint`, form `k` and `shrinkMaps` to Pinnacle
  closing lines (log loss against the margin-free price) instead of results alone: each line is
  a sharp target, a stage of results is mostly noise. Past lines are collected in groups (user,
  2026-12-02) with `scripts/research/closing-lines.ts <from> <to>` (about 4 OddsPapi requests a
  group; local cache only, `docs/scripts.md`). By date, not by tournament id: past seasons sit
  under older ids (ESL Pro League 2026 is 2392, not 400108). Groups, matching the team histories'
  window (Aug 21 - Nov 19): [x] 1: Sep 21 - Oct 19 · [x] 2: Oct 19 - Nov 19 · [x] 3: Aug 21 - Sep 21
  (all collected 2026-12-02: 193 matches, 187 with a closing line, 184 of them Pinnacle).
  Only matches between the 32 registry teams are kept (the ones the model can rate). The fit
  itself is after the event. First number: v0.4.0 replayed on the 65 Major matches with a closing line diverges 0.0128
  from it (mean KL, market against model); the Major's results scored the model 0.2251 and the
  market 0.2320 (Brier, 65-68 matches: noise).
- **Map-pick advantage (test only).** They fit +0.12 logit for a team on its own pick
  (`cs2pickems.com/ratings.json`, 2026-11-21, 1,942 prices). Replay with it as a candidate value;
  ship only with our own evidence (see "Map-pick advantage" above).

Pick'Em (same review): solve the recommended lineup exactly as an assignment problem
(`modelSwissPicks` is greedy plus pair swaps and says it can miss gains), and show the "before
start" lineup each stage locked with, with each pick's chance then and now (fits "Fix the Pick'Em
page" below).

Next steps:
- Before the playoffs (Dec 2-9): the Bo5 veto check (again before Dec 13) and the playoff stage by
  date check (below). The playoffs review is a routine on Dec 14, after the final (archive).
- After the event: LPDB backtests (the user applies for access), real retuning, CT/T sides in the
  model, round markets; site and chore items under "After the event".

### Project review (2026-12-01)

A full review of the repo, git flow, CI, hooks, skills and docs. The four urgent items were done on
2026-12-01 (#108-#111), and on the same day, at the user's request, the rest: git settings and
merging (#113-#115), future events (#117-#119), docs and token cost (#120, #121, #125, this
archive) and code (#122, #124). What they did is in `docs/roadmap-archive.md`. Left open:

**Git and merging**
- **Required checks on pull requests (after the event, user 2026-12-01).** "Merges only with the
  check green" is still a habit. A ruleset requiring `check` and `history` would also refuse the
  poller's direct pushes: GitHub does not accept GitHub Actions as a bypass actor on a personal
  repository (tested 2026-12-01). After the final: give the poller a deploy key of its own (write
  access; deploy keys can bypass), push with it from `poll.yml` (together with the Actions upgrade
  under "After the event"), test it on a throwaway ruleset, then add the ruleset (bypass: admin
  role, deploy keys, the Claude app). Not mid-event: it swaps the poller's push credential.

**Code**
- **`scripts/lib/log-results.ts` in unit tests.** 16% of its lines run in unit tests (the bracket
  placement); the rest runs only in the end-to-end flow checks, which start a subprocess in a copy
  of the repo that the coverage report does not count. Covering more needs its file access passed
  in (a repo root other than this checkout): after the event, not while it is live code.
- **Large components.** `MarketOddsPage.tsx` (about 700 lines) and `SwissBracket.tsx` (about 480).
  Split them only when they are next changed; build the reworked Pick'Em in parts from the start.

**Model and research**
- **Request LPDB access now.** Real tuning needs backtests on past Majors (see "Backtests on past
  Majors"); access takes time to be granted, so ask before the event ends.

### Other open items

- **Series-level backtest; VRS gap on maps (found 2026-11-29).** The map backtest
  (`scripts/backtest.ts`) says the VRS gap is too steep for single maps between top teams and that
  three months of map offsets add noise; the Major replays say the opposite for whole series (a
  flatter gap scored Stage 2 at 0.225 against 0.193). Group the history's maps into series, simulate
  each with the veto, and score that before changing `perVrsPoint` or `shrinkMaps` (both capped at
  10% per stage; a bigger step needs the backtest and a `core/*` decision).
- **Bo5 final veto.** The Bo5 final is Valve's rule for all Majors; its veto order is not published.
  `veto.bo5` copies PGL's Cluj-Napoca 2026 grand final and is marked `unverified`.
  If PGL publishes the Singapore procedure before Dec 13, replace it and drop the flag
  (`docs/rules.md`). Checked 2026-12-01: Valve's rulebook unchanged since `621b7d9`, Liquipedia's
  playoffs page (rev 3473943) and the web say only "Bo5"; check again before the final.
- **Playoff stage by date.** The poller picks the playoff stage by its dates (Dec 9-14), tested over
  the real calendar since 2026-12-01 (`scripts/lib/pick-stage.test.ts`); still check the first live
  poll after Stage 3 advances.
- **Other free odds sources (checked 2026-11-24, none usable).** Closing lines now come from
  OddsPapi (archive, 2026-12-02). For the record:
  [Kalshi](https://kalshi-public-docs.s3.amazonaws.com/Kalshi-Developer-Agreement.pdf) has a market
  for every game of this Major and a public API, but its Developer Agreement (v1.1, §3) limits the
  API to a member's own trading and forbids storing, sharing or benchmarking with its data;
  [OddiWire](https://oddiwire.com/docs.html) (free 100 calls/day) is one odds supplier's prices, drops
  a match once it finishes, and its terms do not say whether the prices may be shown; the
  [mwasoft CS2 API](https://www.producthunt.com/products/cs2-real-time-odds-api-by-mwasoft) gives its
  own model's odds, not a market. CSGOEmpire (the Market odds page) cannot be automated either:
  its terms forbid bots and scripts.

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
- **Market pick rule: review again after Stage 3.** Reviewed 2026-12-01 on Stages 1+2 (archive):
  no change, the playoffs keep +5 pp and skip little data. Check again with Stage 3 added (the
  playoffs have only about 8 matches, so a new rule would start with the next event).
  - **Per-confidence split on the Market odds page**, so the record shows which kinds of picks work.
- **Score picks by closing-line value (idea, 2026-12-01).** Slips win or lose mostly by luck (Stage
  2: 1 of 8 slips, 8 of 17 legs), so a stage of results says little about whether the edges are
  real. Closing-line value does: for each pick, compare the odds it was built from (CSGOEmpire, the
  evening before) with the closing odds (OddsPortal, already read after each round). If the line
  keeps moving toward the model's picks, the model knows something the market learns later; if it
  moves away, the "edge" is only disagreement. Add the closing odds and the move per pick to the
  Market odds page and the `review-stage` scoring. Scoring only: no prediction changes.
- **Pick rule by reason (user, 2026-12-03).** The model is not meant to follow the market: a value
  pick is worth taking because the model has its own reason to see a match differently. Each pick
  now shows its reasons (rating before the event, this event's results, maps, news; archive, Done
  2026-12-03), and `score-stage.ts` scores picks by the part that adds the most. Open: if a part
  does not hold up over Stage 3 and the playoffs, the pick rule asks for one that does (for example
  no picks made mainly by the pre-event rating). First numbers (`score-stage.ts`, 2026-12-03, Stage 3
  round 2 under way; Stage 1 rounds 1-4 cannot be split, see `docs/model.md`): in Stages 2-3 the
  pre-event rating was the main reason for 19 of 25 played picks, which won 8 (model expected
  11.4, market 9.3, −0.8 units: Stage 2 +3.6, Stage 3 −4.4); results or maps for 6 (3 won, +2.9
  units). A
  pick-rule change: score it on all logged rounds first (`build-slips.ts --replay`); it starts with
  the next event at the earliest (the rule is fixed per stage, `docs/model.md`). Decide at the
  playoffs review, with closing-line value (above) next to it.
- **Bet slips: later steps.** Built 2026-11-27 (`docs/roadmap-archive.md`). Open: review the
  safer/riskier split again after Stage 3 (Stage 2, archive: 8 slips, too few to change it);
  per-slip notes on why a pick was left out.
- **Fix the Pick'Em page (user, 2026-11-24).** It works oddly: picks don't lock, and the flow doesn't
  make sense. Go through it with the user first to list what should lock when (e.g. after a stage
  starts) and what feels wrong, then fix. Postponed by the user on 2026-11-27 (a bigger job; no date
  set). In the site redesign its tab shows a "work in progress" banner until this
  rework is done (user, 2026-12-11): built in A2 phase 8. The old picks board and its browser
  store are in git (`PickemPage.tsx` and `pickem-store.ts` at commit 5630c8d); `engine/pickem.ts`
  and `useSwissOutcomeSimulation` are kept for the rework.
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
- **UI audit misses React development warnings (2026-12-13).** `npm run ui-audit` measures the
  production build, where React stays silent about effect loops ("Maximum update depth exceeded");
  one in the A2 event tabs (phase 4) burned CPU unseen until the dev server showed it in phase 5.
  Idea: also load each page once in the dev server (or a development build) and fail on console
  errors there.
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
- **Calibration by format (idea, 2026-12-11).** The Stage 3 re-fit (archive, 2026-12-06) split by
  format: Bo1s want a sharper model (40 matches, k 2.07, range 0.55-3.95), Bo3s a flatter one (59,
  k 0.65, 0.00-1.39). Neither excludes 1, so no change now. If it holds, the cause may be how a
  map chance becomes a series chance (Bo3s compound the map edge; day form was tested and rejected
  on 2026-12-02). Test with the LPDB backtests: fit k per format on past Majors and the history
  series; ship a per-format factor only if both agree, as a new version, within the cap.
- **Matchup and odds over time (idea).** Today's two placeholder pages (head-to-head with veto
  and map chances; how each team's chances moved round by round) are dropped from the A2 site
  (user, 2026-12-12). Bring them back as real pages later if wanted. The team page is covered by
  Teams in the visual upgrade.
- **Hosting.** The site is a static build and runs locally only. Left for later, after the visual
  upgrade (user, 2026-12-11), and kept out of its plan. It will run on the user's own domain,
  never a default host URL such as `<user>.github.io`. To settle then: the host (the repo is
  public, so GitHub Pages is free), a publish step on every push to main, Liquipedia's credit on
  the site, a "not betting advice" line, and whether the odds providers' terms allow showing their
  odds on a public site.
- **Next event.** The `new-event` skill sets it up (`.claude/skills/new-event/SKILL.md`).
- **Multi-event site (user, 2026-12-09).** From a Major prediction site to a CS2 event prediction
  site that holds 5-10 events. Mockups are in a private design canvas (the user has the link).
  Direction: mockup "A", toned down ("A2", to confirm). Dark; the live event as a banner with
  title odds and next matches; upcoming events as tiles with their own colour, mark and
  countdown; finished events with winner and our score. The first "A" tried too hard. Plan:
  - Routes: `#/` becomes the events home; each event at `#/e/<event-id>/…` with today's pages
    (stages, playoffs, Pick'Em, market odds, accuracy); old routes redirect to the current event.
    Teams, track record and methodology become site-wide.
  - Nav: site links plus an event switcher (live, upcoming, finished); stage tabs move under the
    event's header.
  - Data: `site/src/lib/data.ts` already loads every event's config; add tier, location, prize pool
    and a look (colour, short mark, pattern) to the config, and a light "announced" config for
    events whose teams are not known yet. Load each event's snapshots only when it is opened.
  - No organiser logos (trademarks): each event gets its own mark, colour and pattern.
  - The `docs/core/design.md` change (status colours, event colours, image gradients) is phase 0
    on `feat/a2-site` (2026-12-13); main keeps today's rules until the switch.
- **Season timeline (idea, user 2026-12-09).** A calendar strip across the season (months, each
  event as a bar, a "today" line), from mockup "B". Fits the events home or an "All events" page.
- **Market odds page: wording and framing of picks (user, 2026-12-11).** Look at how the page
  describes and shows its picks. Late in an event there are fewer matches and the remaining teams
  are closer, so picks are harder to get right and there is less to bet on. Make clearer that a pick
  is a value pick (the model's chance above the market's, often an underdog), not a recommendation
  or a tip on who wins. Show the user options before changing the wording.
- **Round markets (idea, 2026-11-24).** Price round handicaps and total rounds: turn a map chance
  into a per-round win rate and simulate MR12 with overtime. Rough (ignores pistol rounds, economy and
  CT/T sides), so it needs real round scores to check before it is shown.
- **Small chores.** Bo1 vs Bo3 splits in the team notes are "not collected yet".
- **CI runner pinned (2026-12-10).** `ubuntu-latest` moved to Ubuntu 26.04, where
  `npx playwright install --with-deps chromium` fails (font packages missing), so the check job
  in `.github/workflows/check.yml` runs on `ubuntu-24.04`. Move it back once a Playwright release
  supports 26.04 (and before GitHub retires 24.04).
- **GitHub Actions versions.** The poll and check workflows use `actions/checkout@v4`,
  `setup-node@v4` and `upload-artifact@v4`, which GitHub already forces from Node 20 onto Node 24
  (warning in every run). v7 is out; upgrade after the event, not mid-event (the poller pushes with
  the checkout's credentials), together with the poller's deploy key ("Required checks on pull
  requests", above).
