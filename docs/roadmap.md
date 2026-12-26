# Roadmap

What is open, and ideas for later. Keep it current: move finished items to **Done** in
`docs/roadmap-archive.md` (newest first) in the same PR, and add new problems or ideas here rather
than only in chat. Live odds and stage status belong in `data/events/<id>/status.md`, not here.

## Order of work (agreed with the user 2026-12-22)

Start here when the user asks what to do next. From the setup review of 2026-12-22 (step 1, the
quick fixes to hooks, skills and docs, is done: archive). Each step is its own session and PR (or a
few), and stops for the user before the next.

1. **The switch to the new site.** Done (archive). New work goes in small PRs to main, no long-running
   branches.
2. **PGL Bucharest (17 Jan 2027), the first event that is not a Major.**
   - Done (2026-12-22): PGL's rules checked against ours (`docs/rules.md`), match ids and rating sets kept
     apart per event, the three new teams and current rosters, January in the poller.
   - Decided (user, 2026-12-22): teams carry on with their last Major ratings, model 0.5.0
     (`docs/model.md`, "Starting the next event"); forfeits move no ratings.
   - Done (2026-12-23): the HLTV pages of B8, BBL and Betclic Apogee; facts and lineups checked again;
     team forms per event on the site, and a folder per HLTV data window.
     PGL seeds the event by Valve's list of **4 Jan 2027** (`docs/rules.md`).
   - Rehearsed 2026-12-23 on made-up results: ratings, both flow checks, every page before, during and
     after. Runs again with `node scripts/rehearse-event.ts pgl-bucharest-2027`.
   - Runs by `docs/event-blueprint.md` (2026-12-23): checks, lineup table and start check need nobody. Dates:
     daily checks from 3 Jan, 4 Jan Valve's list, 10 Jan first day it may start, 14 Jan poll chain, 16 Jan 20:00 UTC
     first prediction. The routines (5 Jan, 10-16 Jan, 15 and 16 Jan) exist (`docs/automation.md`).
   - Once published: the playoff start day and round dates in the config.
   - The poller reads each round's odds by itself from round 1 (2026-12-23, archive). After the first
     reading (16 Jan, 20:00 UTC) look once: are all 16 team names matched, did the slips build?
   - Early January: did any of the 16 teams play the BLAST Bounty qualifiers (part of the "event seeds" run)?
   **Then PGL Cluj-Napoca (13 Feb 2027)**, each its own PR:
   - Model 0.6.0: each team carries on from the newest set that rated it (NAVI, THE ONE and 100 Thieves are not
     in Bucharest's), and games between events count. Evidence for counting them, on Valve's match lists
     (about 8,000 series, Brier with every game against a rating frozen N days): 14 days 0.2315 against
     0.2334, 30 days 0.2314 against 0.2351, 60 days 0.2315 against 0.2369. Test against 0.5.0 first.
   - Wider uncertainty after a lineup change. One new player: true strength spread about 25-30 map points more
     than usual, three or more about 100; on new matches it barely moved the score (0.2356 to 0.2353).
   - February in the poll workflow's months. One-line site notes for lineup changes and "last checked"
     (options on `#/lab` first).
   BLAST and IEM formats (groups, double elimination) are shown, not predicted.
3. **UI quality,** alongside step 2 or after it. Built 2026-12-22 (archive): the variants page, click
   tests, the text and spacing scale, the empty height check. Left: approved screenshots of a few key
   pages ("Visual regression screenshots", below); before and after pictures in every UI report; the
   design critique or the `ui-reviewer`, not both.
4. **Later:** backtests on past Majors, then real tuning ("Model"); required checks with a deploy key
   and the Actions upgrades ("Repo and automation"); hosting ("Site").

**The user's three tracks (named 2026-12-23),** planned one by one next to the steps above:

- **A. Automatic information without the Mac.** Odds before every round: done 2026-12-23 (archive). Next:
  what still needs HLTV in the user's Chrome (map stats, pick and ban shares, match histories). Look for a
  free source whose terms allow automation, or measure how much the model loses without them.
- **B. A new name and logo.** "Major" no longer fits, other events are covered. Name first: the domain
  depends on it. Ideas and addresses are kept outside this public repository until the address is bought.
- **To talk through with the user: automatic odds and how the site shows them (user, 2026-12-23).** Before
  anything on the Market odds page changes. Topics: how the automatic reading works (when, Pinnacle, the
  fallbacks); what a public site shows (today only the margin-free chance; CSGOEmpire's own odds stay on the
  Mac, `docs/sources.md`); the user's idea to show the highest odds on offer, or odds other than the exact
  ones we are given; payouts on slips, which look too high without the bookmaker's margin. To check first:
  what OddsPapi's terms allow on a public site (they do not say; ask them), and the cost in requests of
  reading several bookmakers (one request each).
- **C. Public, on the user's own domain.** See "Hosting" below; what must be settled first is listed there.

Decided against (2026-12-22): more plugins, routines or agents, and a full component catalogue.

## Next event

- **Bo5 final veto.** PGL publishes it from 2027 (`docs/rules.md`, the same steps we use). For Valve's
  Majors: the Bo5 final is Valve's rule; its veto order is not published.
  `veto.bo5` copies PGL's Cluj-Napoca 2026 grand final and is marked `unverified`. Singapore's
  procedure was not published when last checked (2026-12-01, `docs/rules.md`). See how the Singapore
  final's veto really went, and look again before the next Bo5.
- **From the playoffs review (2026-12-14, `accuracy.md`, "Whole event").** Before the next Major:
  re-run the calibration fit with the playoffs and the next event's matches before touching the
  scale; collect market odds from the first stage on; look at how fast in-event results move a rising
  team's rating (THE ONE, G2); make `replay-stage.ts` support playoffs, so every version is scored
  there too; name the candidate versions before the event, so none is tuned on its own results.
- **Nemiga's logo is marked temporary.** Liquipedia's team template uses
  `Nemiga Gaming 2020 temporary.png`. Re-run `research/team-logos.ts` before each event; it picks up
  a new file once Liquipedia changes the template.
- **Short names by date.** `research/short-names.ts` reads the undated team template, so GOSH and
  THE ONE got their `shortName` by hand. Dating the template for renamed teams (as `team-logos.ts`
  does) would set it automatically.

## Model

Still in force for every upgrade: a new version in its own rating set, scored alongside the official
one, in its own PR; existing weights keep the 10% cap per stage (`docs/core/model-principles.md`, rule
7); a version runs in the playoffs only if it is in the config before the last Swiss match ends (the
poller saves every version's round 1 snapshot when that stage advances).

- **Backtests on past Majors.** Parameter changes are capped at 10% per stage until backtests exist.
  Bracket fixtures for Austin 2025 and Cologne 2026 are in `engine/playoffs/fixtures/`, Swiss
  replays in `engine/swiss/fixtures/`. All free: each Major's results through the MediaWiki API
  (a few pages per Major, cached), the VRS standings published before it (Valve's GitHub). Start
  with the VRS prior alone (the map parts were about neutral in the v0.3 backtest); team map
  histories before a past Major only if that needs them, read from HLTV in Chrome as for Singapore.
  No LPDB (decided 2026-12-14, `docs/sources.md`).
- **Closing lines as the tuning target** (from a review of cs2pickems.com, user, 2026-12-02). Fit `perVrsPoint`, form `k` and `shrinkMaps` to Pinnacle
  closing lines (log loss against the margin-free price) instead of results alone: each line is
  a sharp target, a stage of results is mostly noise. Past lines are collected in groups (user,
  2026-12-02) with `scripts/research/closing-lines.ts <from> <to>` (about 4 OddsPapi requests a
  group; local cache only, `docs/scripts.md`). By date, not by tournament id: past seasons sit
  under older ids (ESL Pro League 2026 is 2392, not 400108). Groups, matching the team histories'
  window (Aug 21 - Nov 19): [x] 1: Sep 21 - Oct 19 · [x] 2: Oct 19 - Nov 19 · [x] 3: Aug 21 - Sep 21
  (all collected 2026-12-02: 193 matches, 187 with a closing line, 184 of them Pinnacle).
  Only matches between the 32 registry teams are kept (the ones the model can rate). The fit
  itself is still to do. First number: v0.4.0 replayed on the 65 Major matches with a closing line diverges 0.0128
  from it (mean KL, market against model); the Major's results scored the model 0.2251 and the
  market 0.2320 (Brier, 65-68 matches: noise).
- **Series-level backtest; VRS gap on maps (found 2026-11-29).** The map backtest
  (`scripts/backtest.ts`) says the VRS gap is too steep for single maps between top teams and that
  three months of map offsets add noise; the Major replays say the opposite for whole series (a
  flatter gap scored Stage 2 at 0.225 against 0.193). Group the history's maps into series, simulate
  each with the veto, and score that before changing `perVrsPoint` or `shrinkMaps` (both capped at
  10% per stage; a bigger step needs the backtest and a `core/*` decision).
- **Calibration by format (idea, 2026-12-11).** The Stage 3 re-fit (archive, 2026-12-06) split by
  format: Bo1s want a sharper model (40 matches, k 2.07, range 0.55-3.95), Bo3s a flatter one (59,
  k 0.65, 0.00-1.39). Neither excludes 1, so no change now. If it holds, the cause may be how a
  map chance becomes a series chance (Bo3s compound the map edge; day form was tested and rejected
  on 2026-12-02). Test with the backtests on past Majors: fit k per format on past Majors and the history
  series; ship a per-format factor only if both agree, as a new version, within the cap.
- **Map-pick advantage.** Whether the team that picked a map wins it more often. Liquipedia gives
  the decider but not who picked; that needs each match's HLTV veto (interactive only). cs2pickems.com
  fits +0.12 logit for a team on its own pick (`cs2pickems.com/ratings.json`, 2026-11-21, 1,942
  prices): replay with it as a candidate value, ship only with our own evidence.
- **Player form.** HLTV team or player ratings as a capped rating adjustment; new data, so last.
- **Map guesses (user, 2026-11-24).** The veto in `engine/veto.ts` picks the likely map for every
  match, but the site does not show it since the team panel's "Why" was removed, and nothing scores
  it. Stage 1 rounds 1-2 by hand: right map in 2 of 10 matches (chance about 1 in 7). Known cause: a
  map a team never played (Cache) gets offset 0 unless the team has 15+ maps, so the simulated veto
  leaves it in and it often ends up as the guess, while real teams ban it. Options: show per-map
  chances from the simulation, score more map guesses on the Accuracy tab (today: Bo1 only), treat an unplayed map as
  a likely ban at smaller samples (changes predictions: ask first). v0.2 (habits) fixed the cause
  from Stage 2; from 2026-11-27 snapshots save each match's map chances for scoring.
  Related, found 2026-11-24: in Bo1 the reason "HEROIC +32 rating on average" (round 3 vs M80) sat
  next to a 49% chance. Not a bug: HEROIC's edge is on Ancient, Inferno and Nuke (62-64%), M80 bans
  those, HEROIC bans its weak maps, and the expected decider Mirage is 50/50. The average over all
  seven maps misleads in a Bo1; the reason could name the likely map's chance first. The bans rest
  on small samples (e.g. HEROIC 3-4 on Mirage, M80 1-4 on Inferno).
- **Underdogs above the market.** In Stage 1 rounds 1-3 the model gave the underdog more than the
  bookmaker in most matches. Either the market is wrong or the model pulls toward 50% too much. The
  calibration re-fit on all 99 Swiss matches gave no reason to change the scale (archive, 2026-12-06),
  and over the event the model and the market were level (`accuracy.md`). Look again with the next
  event's odds; any change goes through `review-stage` (capped).
- **CT and T sides (idea).** The model ignores which side a team is stronger on; needs round data.
- **Round markets (idea, 2026-11-24).** Price round handicaps and total rounds: turn a map chance
  into a per-round win rate and simulate MR12 with overtime. Rough (ignores pistol rounds, economy and
  CT/T sides), so it needs real round scores to check before it is shown.

## Value picks and market odds

- **Pick rule by reason (user, 2026-12-03).** The model is not meant to follow the market: a value
  pick is worth taking because the model has its own reason to see a match differently. Each pick
  now shows its reasons (rating before the event, this event's results, maps, news; archive, Done
  2026-12-03), and `score-stage.ts` scores picks by the part that adds the most. Whole event
  (`accuracy.md`, 2026-12-14): picks made mainly by the pre-event rating won 10 of 21 (model expected
  14.1, market 11.5), picks made by this event's results 4 of 5 (+9.6 units), too few to be sure.
  Open, to decide before the next event's first odds: only picks made by results or maps, until
  rating-only ones prove themselves. First numbers (`score-stage.ts`, 2026-12-03, Stage 3
  round 2 under way; Stage 1 rounds 1-4 cannot be split, see `docs/model.md`): in Stages 2-3 the
  pre-event rating was the main reason for 19 of 25 played picks, which won 8 (model expected
  11.4, market 9.3, −0.8 units: Stage 2 +3.6, Stage 3 −4.4); results or maps for 6 (3 won, +2.9
  units). A
  pick-rule change: score it on all logged rounds first (`build-slips.ts --replay`); it starts with
  the next event at the earliest (the rule is fixed per stage, `docs/model.md`). Look at
  closing-line value (below) next to it.
- **Market pick rule: review again with the whole event.** Reviewed 2026-12-01 on Stages 1+2
  (archive): +5 pp and skip little data, kept for the rest of the event. Check again with Stage 3 and
  the playoffs added; a new rule starts with the next event.
  - **Per-confidence split on the Market odds page**, so the record shows which kinds of picks work.
- **Score picks by closing-line value (idea, 2026-12-01).** Slips win or lose mostly by luck (Stage
  2: 1 of 8 slips, 8 of 17 legs), so a stage of results says little about whether the edges are
  real. Closing-line value does: for each pick, compare the odds it was built from (`bookmaker-odds.json`) with the closing line
  (`benchmarks.json`); from PGL Bucharest both are Pinnacle's, so like for like. If the line
  keeps moving toward the model's picks, the model knows something the market learns later; if it
  moves away, the "edge" is only disagreement. Add the closing odds and the move per pick to the
  Market odds page and the `review-stage` scoring. Scoring only: no prediction changes.
- **Bet slips: later steps.** Built 2026-11-27 (`docs/roadmap-archive.md`). Open: review the
  safer/riskier split on the whole event (Stage 2 alone, archive: 8 slips, too few to change it);
  per-slip notes on why a pick was left out.
- **Market odds page: wording and framing of picks (user, 2026-12-11).** Look at how the page
  describes and shows its picks. Late in an event there are fewer matches and the remaining teams
  are closer, so picks are harder to get right and there is less to bet on. Make clearer that a pick
  is a value pick (the model's chance above the market's, often an underdog), not a recommendation
  or a tip on who wins. Show the user options before changing the wording.

## Site

- **Empty space, the user's choice (2026-12-22).** The audit now lists these as warnings, in amber on
  its `-gaps.png` pictures; each would change a layout the user picked, who kept them on 2026-12-22:
  home's Finished card at 1440 px (one row beside fuller cards), "What a pick is" on Market odds, the later rounds on an opened Accuracy stage, and
  cards with something in each corner (Teams top three, Methodology, a Swiss group's tag).
- **First-time visitor review (2026-12-22): left over.** Its four main findings are built (archive).
  Noted, no options made yet: "Brier score" as the headline quality number; the Pick'Em tab leading
  to an empty page; a slip's chance below its match's (Low confidence picks count a cautious chance, `engine/bet-slips.ts`) with
  nothing saying so; ✗ on a 33% chance in the stage panel; ratings and VRS explained only on
  Methodology, which also says to click a prediction for a what-if without saying it needs an
  unplayed match.
- **"Who wins" during a round (idea, phase 6).** The overview reads the latest snapshot, so during a
  round it lags the Playoffs page's live simulation by the matches played since (the page dates it
  and drops teams knocked out). Running the same simulation there would match; worth it only if the
  lag bothers during the next live event.
- **Hosting.** The site is a static build and runs locally only. Left for later, after the visual
  upgrade (user, 2026-12-11), and kept out of its plan. It will run on the user's own domain,
  never a default host URL such as `<user>.github.io`. Suggested to the user 2026-12-23, not decided:
  - **Host: Cloudflare.** Free for a static site: no traffic limit, own domain, 500 builds a month
    ([limits](https://developers.cloudflare.com/pages/platform/limits), read 2026-12-23). Vercel's free plan is
    for non-commercial use only ([fair use](https://vercel.com/docs/limits/fair-use-guidelines)).
  - **Publishing:** not on every push. Main got 530 commits from 21 Nov to 13 Dec 2026, over the free builds:
    batch them, or build only when shown data changes.
  - **Database:** not needed until visitors save something (Pick'Em picks, accounts).
  - **To settle first:** OddsPapi's word on showing odds or chances on a public site, whether the bet slips are
    public, a "not betting advice" line, Liquipedia's credit on the site, the unfinished Pick'Em page.
  - **When:** after PGL Bucharest and the Cluj-Napoca model work; earlier if the name is settled.
- **Fix the Pick'Em page (user, 2026-11-24).** It works oddly: picks don't lock, and the flow doesn't
  make sense. Go through it with the user first to list what should lock when (e.g. after a stage
  starts) and what feels wrong, then fix. Postponed by the user on 2026-11-27 (a bigger job; no date
  set). In the site redesign its tab shows a "work in progress" banner until this
  rework is done (user, 2026-12-11): built in A2 phase 8. The old picks board and its browser
  store are in git (`PickemPage.tsx` and `pickem-store.ts` at commit 5630c8d); `engine/pickem.ts`
  and `useSwissOutcomeSimulation` are kept for the rework.
- **Pick'Em lineup (2026-12-02).** Solve the recommended lineup exactly as an assignment problem
  (`modelSwissPicks` is greedy plus pair swaps and says it can miss gains), and show the "before
  start" lineup each stage locked with, with each pick's chance then and now. Fits the rework above.
- **Pick'Em picks on every device.** The old board kept picks in one browser; A2 has no board until
  the rework. Decide then, for a public site, whether to keep that or save them somewhere shared.
- **Pick'Em history of experts (user, 2026-11-23).** A tab with past Major Pick'Em
  picks by content creators, casters and players, scored against the real results and against random
  picks, to test the hunch that "by the book" picks do no better than chance. Needs dated, sourced
  pick lists; the scoring can reuse `engine/pickem.ts`.
- **Stage page layout revisit.** The Stage 1 page feels complex: too much information at once, hard to
  read at a glance. Simplify after core features are settled (user, 2026-11-23). Ideas parked until
  then: per-match market % on the Accuracy tab's match cards (the data is already in `benchmarks.json`).
  First and second passes done 2026-11-24 (`docs/roadmap-archive.md`); the `ui-review` skill checks the rest.
- **Season timeline (idea, user 2026-12-09).** A calendar strip across the season (months, each
  event as a bar, a "today" line), from mockup "B". Fits the events home or an "All events" page.
- **Matchup and odds over time (idea).** Today's two placeholder pages (head-to-head with veto
  and map chances; how each team's chances moved round by round) are dropped from the A2 site
  (user, 2026-12-12). Bring them back as real pages later if wanted. The team page is covered by
  Teams in the visual upgrade.
- **UI audit misses React development warnings (2026-12-13).** `npm run ui-audit` measures the
  production build, where React stays silent about effect loops ("Maximum update depth exceeded");
  one in the A2 event tabs (phase 4) burned CPU unseen until the dev server showed it in phase 5.
  Idea: also load each page once in the dev server (or a development build) and fail on console
  errors there.
- **Visual regression screenshots.** CI could compare each page's screenshots with the last approved
  set and flag any change for a look. Needs fixed test data first (live data changes every round):
  PGL Singapore is finished, so a frozen copy of it would do.
- **Large components.** `MarketOddsPage.tsx` (about 700 lines) and `SwissBracket.tsx` (about 480).
  Split them only when they are next changed; build the reworked Pick'Em in parts from the start.

## Repo and automation

- **Required checks on pull requests (user, 2026-12-01; possible now the event is over).** "Merges only with the
  check green" is still a habit. A ruleset requiring `check` and `history` would also refuse the
  poller's direct pushes: GitHub does not accept GitHub Actions as a bypass actor on a personal
  repository (tested 2026-12-01). Next: give the poller a deploy key of its own (write
  access; deploy keys can bypass), push with it from `poll.yml` (together with the Actions upgrade
  below), test it on a throwaway ruleset, then add the ruleset (bypass: admin
  role, deploy keys, the Claude app). Not while an event runs: it swaps the poller's push credential.
- **GitHub Actions versions.** The poll and check workflows use `actions/checkout@v4`,
  `setup-node@v4` and `upload-artifact@v4`, which GitHub already forces from Node 20 onto Node 24
  (warning in every run). v7 is out; upgrade between events, not during one (the poller pushes with
  the checkout's credentials), together with the poller's deploy key ("Required checks on pull
  requests", above).
- **CI runner pinned (2026-12-10).** `ubuntu-latest` moved to Ubuntu 26.04, where
  `npx playwright install --with-deps chromium` fails (font packages missing), so the check job
  in `.github/workflows/check.yml` runs on `ubuntu-24.04`. Move it back once a Playwright release
  supports 26.04 (and before GitHub retires 24.04).
- **Dependency updates (2026-12-22).** Due now that the event is over. Dependabot alerts are on
  (`docs/automation.md`, "Repository settings"); its update pull requests are not set up.
- **`scripts/lib/log-results.ts` in unit tests.** 16% of its lines run in unit tests (the bracket
  placement); the rest runs only in the end-to-end flow checks, which start a subprocess in a copy
  of the repo that the coverage report does not count. Covering more needs its file access passed
  in (a repo root other than this checkout): between events, not while it is live code.
- **Edits to `docs/core/` through Bash (2026-12-22).** The guard hook sees only the Edit and Write
  tools, and CI guards snapshots and results, not `docs/core/`. If it ever happens: a check that a PR
  touching `docs/core/` comes from a `core/*` branch.
- **Small chores.** Bo1 vs Bo3 splits in the team notes are "not collected yet".
