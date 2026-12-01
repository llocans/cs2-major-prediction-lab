# Roadmap

What is done, what is open, and ideas for later. Keep it current: move finished items to **Done** in
the same PR, and add new problems or ideas here rather than only in chat. Live odds and stage status
belong in `data/events/<id>/status.md`, not here.

## During PGL Major Singapore 2026 (Nov 24 - Dec 13)

### Model upgrades: v0.2 for Stage 2, v0.3 for Stage 3 (agreed with the user 2026-11-26)

Stage 1 stays as it is: the test run of model v0.1 (snapshots are never edited). After 26 of its 33
matches the model's Brier score was 0.250 (the same as always saying 50%), the market's 0.269, and
the Bo1 map guess was right in 2 of 20 matches (guessing at random would get about 3). Too few
matches to tell skill from luck, so each upgrade is small, checked and run next to the old model.

**How each upgrade ships**
- The event config names the model version per stage; Stage 1 keeps v0.1.
- The previous version keeps running next to the new one on the same matches and is scored on the
  same results (a fair head-to-head on the Track record page, which names the version per stage).
- Before release, the new version replays Stage 1 from its pre-round data (a sanity check, not
  proof: 33 matches). Replaying v0.1 must give the saved numbers back (match odds within about
  1 pp: rounds 1-4 counted match odds from the runs before 2026-11-25).
- Model changes go in their own PRs, never mixed with UI or poller changes. Data collection is
  never part of a code PR. Poller PRs merge only while no match is live (`scripts/merge-window.ts`)
  or, since 2026-12-01, when they cannot change what a running check logs (`docs/automation.md`).
- Existing weights keep the 10% cap per stage; new inputs are allowed when the Stage 1 replay
  shows no harm and the old version runs alongside (`docs/core/model-principles.md`, rule 7).

**Hard deadlines**
- v0.2 merged before Stage 1's last match ends (Nov 27, last match 13:00 Riga, ends about 16:00):
  the poller saves Stage 2's round 1 snapshot the moment Stage 1 finishes. Aim for noon. Then tag
  `stage2-start`.
- v0.3 merged before Stage 2's last match (Dec 1), for the same reason.

**Order of work**
1. Setup (no prediction changes), Nov 26:
   - Roadmap (this section). Principle 7 wording (`core/*` PR).
   - Per-stage model versions, the old version scored alongside, Stage 1 replay script (one PR).
   - Track record page: the model version per stage and the alongside version's score on the same
     matches (UI PR, before Stage 2's first results on Nov 28).
   - Poller: save CT/T half scores and first side per map (in Liquipedia's `{{Map}}` fields
     `t1t`, `t1ct`, `t2t`, `t2ct`, `t1firstside`), save the announced pairings, and wait for a full
     draw before snapshotting (two PRs, merged after the day's matches; the draw one after Stage 1
     has advanced).

   Status 2026-11-26: steps 1 and 2 are done.
2. v0.2 (Stage 2), by Nov 27 noon:
   - Schema and import script for ban/pick habits (a new `vetoes` folder in `data/teams/`), then
     the data for the ~20 teams that may play Stage 2 (interactive, Claude in Chrome; first find a
     page that shows a team's ban and pick rates, HLTV or bo3.gg).
   - Model: the veto uses each team's real ban and pick habits; a better rule for a map a team never
     plays ("Map guesses" below); check the confidence labels against Stage 1 (Medium called 4 of
     11, Low 8 of 12). Regenerate `status.md` in the same PR. `reviewer` agent before merge.
   - Fallback if ban rates need ~200 page reads instead of ~20: v0.2 ships only the "never plays"
     rule and ban habits move to v0.3.
3. Market track, after Stage 1 ends and before Stage 2's first odds (Nov 27-28): the pick rule
   stored per stage with Stage 1 frozen, the pick rule review and the Stage 1 test-run note (one PR),
   then bet slips (own PR). Cut bet slips first if the day runs out. The Stage 1 review routine runs
   by itself on Nov 27; its capped proposals go into v0.3.
   Status 2026-11-27: the pick rule is stored per stage, reviewed (kept for Stage 2) and the Stage 1
   note is up, and bet slips are built (Done below).
4. v0.3 (Stage 3), Nov 28 - Dec 1. Decided with the user 2026-11-27: v0.2 stays unchanged for
   Stage 2; v0.3 fixes the known flaws in the data we already use (age, opponent strength, lineup)
   instead of adding new kinds of data, because 33 matches per stage cannot show whether a new input
   helps. Player data enters only through lineup changes (the lineup filter, capped modifiers for
   stand-ins); player ratings, opponent-specific vetoes and head-to-head wait for backtests (step 6).
   Started 2026-11-29 with the user's defaults: match histories hold map results only (no
   per-match vetoes or half scores: v0.3 reads neither), for all 24 teams that can still play
   Stage 3, read from HLTV in Claude in Chrome.

   **Safety rules for the whole v0.3 work** (so Stage 2 and v0.1/v0.2 are never touched)
   - v0.1 and v0.2 keep `data/ratings/current.json`, its history and their params files exactly as
     they are. Every PR shows that their numbers do not move: the same `simulate.ts` output for the
     current Stage 2 round and the same `replay-stage.ts` scores for Stage 1 before and after.
   - New behaviour sits behind new, optional params fields. A params file without them behaves as
     today, so archived versions never change meaning.
   - Stage 2's config is never edited. Only Stage 3 and the playoffs change, at release.
   - A failure in a version scored alongside never stops the poller (as with alongside snapshots).
   - Code PRs that touch the poller merge only while no match is live; each is checked by
     `npm run check`, the Swiss and playoff flow checks and the `reviewer` agent.

   **Steps**
   1. **Rating sets (PR 1, no prediction changes).** A params file may name a `ratingSet`; versions
      in the same set share one ratings file and must rate teams the same way (checked as today).
      No set: the default set, `data/ratings/current.json` (v0.1, v0.2). Any other set lives in
      `data/ratings/sets/<set>/` with its own `prior.json` (the pre-event build, never changed),
      `current.json` and `history/`. The poller updates every set the event uses: the default set as
      today, then each other set catches up on every result it has not applied yet (each set lists
      the results it applied), so a set that missed a poll heals itself. `build-ratings.ts` builds a
      set's prior and replays the logged results through it. Snapshots, `replay-stage.ts`,
      `simulate.ts` and the site read the ratings of the version they show. The flow checks run a
      second set alongside.
   2. **Match histories (PR 2 for schema and import, then a data commit).** `data/teams/matches/
      <team-id>.json`: one row per map (date, opponent, opponent's VRS rank from the form tables
      when known, LAN or online, map, rounds won and lost, event), window up to 2026-11-21 (the end
      of the map stats window, so nothing from this Major leaks in), with the source and the read
      date. A new import script in `scripts/research/` turns the text copied from HLTV into it.
   3. **Collect** the 24 teams in Claude in Chrome (two page reads per team: all maps, LAN only).
   4. **v0.3 inputs (PR 3, model).** A `ratingBuild` params section, every part optional and off by
      default: recency (half-life in days), opponent strength (weight by the opponent's VRS rank),
      lineup filter (only maps since the team's last roster change in `registry.json`), LAN weight,
      cold-start penalty (capped). Map offsets come from the weighted match history instead of the
      flat counts. Each part has its own unit tests and can be switched off by one value.
   5. **Backtest (same PR).** A new backtest script predicts each history match from only the data
      before it, for v0.2's build and each v0.3 part on and off, and scores them (Brier, hits). The
      values released are the ones the backtest supports; a part that does not help stays off.
   6. **Release (PR 4).** Copy v0.2's params to `archive/0.2.0.json`, make `params.json` 0.3.0 with
      `ratingSet: "0.3"`, build its set, set Stage 3 and the playoffs to 0.3.0 with 0.2.0 and 0.1.0
      alongside, replay Stages 1 and 2 with all three versions (no harm allowed), regenerate
      `status.md`, `reviewer` agent, merge at least half a day before Stage 2's last match (Dec 1),
      tag `stage3-start`.
   Status 2026-11-29: built. Rating sets (#99), match histories (#100 and the data on main), the
   rating build with its backtest. Measured, v0.3.0 is level with v0.2.0 (replays Stage 1 Brier
   0.238 against 0.241, Stage 2 0.196 against 0.193; map backtest 0.282 against 0.283), so it is
   not better yet. **Decided with the user 2026-11-29:** Stage 3 and the playoffs keep v0.2.0 as
   the official model; v0.3.0 (frozen) and v0.1.0 are scored alongside. Values and evidence:
   `docs/model.md`, "Rating build". Tag `stage3-start` once Stage 2 ends.
   **Then v0.4.0 (2026-11-29, user: "do what you think would be better"):** v0.3's build plus
   form since the VRS date and round margins is level on the Major and clearly better on the
   history backtests, so it is Stage 3's and the playoffs' official model, with v0.2.0, v0.3.0 and
   v0.1.0 alongside (`docs/model.md`, "Evidence for v0.4.0").
   Later adjustments follow the same path: a changed rating build gets a new version and a new
   set; a change that only affects predictions (veto, simulation, confidence) keeps the set.

   Context for the decisions: the Stage 1 review (2026-11-27, `accuracy.md`) proposed no parameter
   change; its lessons to check in Stage 2: 60-70% favourites won only 5 of 10, and little-data
   teams (FlyQuest, Lynn Vision, Wildcard) caused the upsets. The cold-start penalty and the
   "Underdogs above the market" decisions (below) use all of Stage 1. A finished stage's page locks
   its Playoffs and Title columns from the next stage's round 1 snapshot in its own model version,
   which is why Stage 3 must keep 0.2.0 alongside.
4b. **v0.4 for Stage 3 (user, 2026-11-29): keep upgrading until the backtests show a real gain.**
   The user does not want to wait for the next event. v0.3.0 stays frozen (its alongside record
   must mean one thing); each upgrade is a new version (0.4.0, 0.4.1, ...), built in its own
   rating set and judged by the same tools before it may run.
   - **Deadline.** A version runs in Stage 3 (official or alongside) only if it is in the config
     before Stage 2's last match ends (Dec 1): the poller saves every version's round 1 snapshot
     the moment Stage 2 finishes. Aim for Dec 1 morning, merged while no match is live. Later
     upgrades can enter the playoffs (its own stage, Dec 10), with fewer matches (7-8) to judge.
   - **Becomes official when** it beats v0.2.0 on the series backtest, the map backtest does not
     contradict it, and the Stage 1 and 2 replays show no harm (rule 7). One stage's alongside record (33
     matches) is too small to decide on alone: a real Brier gap of about 0.01 needs several
     hundred matches. Otherwise it runs alongside.
   - **First: a series backtest** (the missing measuring tool). Group the history's maps into
     series (same day, opponent and event), run each through the veto and the series simulation
     with only earlier data, score series winners. Single-map scores and Major replays disagreed on
     the VRS slope (map backtest: much flatter is better; Stage 2 replay: flatter is much worse), so
     no capped weight moves before this tool says so.
   - **Candidate inputs: different kinds of data, not a longer window** (user's steer):
     1. Round margins: the histories hold round scores; 13-2 says more than 13-11, and offsets use
        win or loss only. Count each map by its round share (the rating update already weighs
        round difference).
     2. Form since the VRS date: VRS points are from 2026-11-02, so later results (IEM Beijing,
        BLAST Rivals, qualifiers) are missing from the prior. Run the rating update over the
        history maps after the standings date.
     3. Map-pick advantage: whether the team that picked a map wins it more often. Liquipedia does
        not say who picked (`pickedBy` stays empty, checked 2026-11-30); it gives the Bo3 decider
        (`decider`), so picks and decider are known but not whose pick. Whose needs each match's
        HLTV veto (interactive only; the stage page lists each match's HLTV id).
     4. Calibration: pull every map chance toward 50% by a fitted factor if the series backtest
        says the model is overconfident (it said so on maps).
     5. Player form: HLTV team or player ratings over the window (one page per team in Claude in
        Chrome), as a capped rating adjustment. New data, so last, and only if 1-4 leave room.
   - Status 2026-11-29: series backtest built (`scripts/backtest.ts --series`); candidates 1
     (round margins) and 2 (form) tested and released as v0.4.0. Open: 3 (map-pick advantage),
     4 (calibration; the history sets want a flatter VRS gap, the Major does not), 5 (player form).
     A v0.4.x that beats v0.4.0 can still enter the playoffs (Dec 10).
   - Calibration on the Major, 2026-11-30 (63 matches, Stage 1 + Stage 2 rounds 1-4, replayed with
     `replay-stage.ts --matches`): v0.2.0 and v0.4.0 both give the favourite 59% on average (the
     market 62%) and still beat the market's Brier. Their favourites at 65%+ won 15 of 17 and 14 of
     16; the 50-65% band was near a coin flip. The best single factor on the log-odds is about 1.5×
     *sharper* for both versions, but its 95% range (0.4-2.8) still includes 1, and Stage 1 alone
     pointed the other way. Re-fit at the Stage 2 review with every Stage 2 match; act (a capped
     sharpening) only if the range then excludes 1 and the series backtest does not disagree.
   - Veto too sure, 2026-11-30 (Stage 2 rounds 1-4, 45 map slots from the snapshots' `maps`):
     the top guess per slot claimed 39% on average and was right 20%; when at least 50% sure, 3 of
     10; maps given under 5% were played 11 times. Ignoring slot order, 5 of 40 played maps had
     under 10% (mostly Bo1 deciders), so the order (which team bans and picks first) is often
     wrong too. Likely causes: map strengths used as exact numbers (FlyQuest's are ±70+ points on
     1-3 maps), the 25-point temperature small against typical gaps, HLTV shares weighted about
     0.9, a team without veto data acting on strength alone (bans its opponent's best map, which
     real opponents did not do to 100 Thieves' Dust2), and an unplayed map counting as average
     for a team under 15 maps.
     Grid the same day (v0.4.0 with temperature 25/50/80/120 × habit weight 1/0.7/0.4, Stage 1-2
     replays): v0.4.0's own settings (25, 1) scored best or level on both map chance (24.6% and
     21.9%) and Brier (0.245 and 0.200); every flatter veto or lower habit weight did worse (habit
     weight 0.4: map chance 15-19%). Flattening the whole veto does not fix it. Next candidates
     need code and target the specific causes: strength uncertainty for teams with little map
     data, the unplayed-map rule under 15 maps, a strength-only team's first ban, and which team
     bans first. Test each on the replays (map chance, Brier; order-free map scoring with the new
     `decider`) before the playoffs (Bo3/Bo5).

5. Before the playoffs (Dec 2-9): the Bo5 veto check, the playoffs review, the playoff stage by date
   check (below), then the playoff bracket in the new style (UI PR).
6. After the event: LPDB backtests (the user applies for access), real retuning, CT/T sides in the
   model, round markets; site and chore items under "After the event".

### Project review (2026-12-01)

A full review of the repo, git flow, CI, hooks, skills and docs. The four urgent items were done on
2026-12-01, one PR each (#108-#111, see Done; the playoffs review is a scheduled routine). On the
same day the user moved the rest (git, future events, docs, code) forward: it is worked on now, in
a session of its own, instead of after the event.

**Still to check live**
- **First automatic stage tag.** The poller has set no stage tag yet. When Stage 2 advances (Dec 1,
  after its last match), check that `stage3-start` is on the commit that added `stage-3-r1.json`
  and that every model version's Stage 3 round 1 snapshot (including `alongside/`) was saved; the
  same for `playoffs-start` when Stage 3 advances. The guard (`guard.yml`) ran green on its first
  push to main; the poller's own guard has not refused anything live yet.

**Git and merging**
- **Required checks on pull requests (after the event, user 2026-12-01).** "Merges only with the
  check green" is still a habit. A ruleset requiring `check` and `history` would also refuse the
  poller's direct pushes: GitHub does not accept GitHub Actions as a bypass actor on a personal
  repository (tested 2026-12-01). After the final: give the poller a deploy key of its own (write
  access; deploy keys can bypass), push with it from `poll.yml` (together with the Actions upgrade
  under "After the event"), test it on a throwaway ruleset, then add the ruleset (bypass: admin
  role, deploy keys, the Claude app). Not mid-event: it swaps the poller's push credential.

**Future events**
- **Stage tags have no event in their name** (`stage1-start`): a second event's tags would collide,
  and the poller skips a tag origin already has. Prefix them with the event id before the next event.
- **The event is named in code.** `poll.yml` sets `EVENT_ID` and runs only in November and December;
  `research/import-match-history.ts` names the event too. Pick the active event from the event
  configs' dates (`scripts/event-window.ts` already computes the windows). Stage tags have no event
  in their name either (`stage1-start`): a second event's tags would collide, and the poller skips a
  tag origin already has. Prefix them with the event id before the next event.
  configs' dates (`scripts/event-window.ts` already computes the windows).
- **A `new-event` skill.** Adding an event is a README checklist; a skill would run the research
  scripts in order and set up the folder (no manual steps).

**Docs and token cost**
- **This roadmap is long (about 530 lines).** Keep open items here; move Done and finished plans
  (the v0.2/v0.3 upgrade plan) to an archive or an event retrospective. The weekly cleanup reads it all.
- **Memory and docs disagree.** Memory still describes market odds from OddsPortal by hand while
  `CLAUDE.md` describes CSGOEmpire through `log-odds`; one memory file name says v0.3 but holds the
  v0.4 status. Consolidate memory; plans belong here, not in memory.

**Code**
- **Test gaps.** `scripts/lib/log-results.ts` (the poller's core, about 480 lines) is covered only
  by the end-to-end flow checks; `engine/veto.ts`, `engine/series.ts` and `engine/swiss/pairing.ts`
  have no tests of their own. Add a coverage report to measure instead of guessing.
- **Catch-all error handlers.** `engine/simulate-swiss.ts`, `scripts/lib/log-results.ts` and
  `scripts/lib/liquipedia-results.ts` catch every error where they mean one case, which also hides bugs
  (`docs/core/engineering.md`: a catch handles a specific case or rethrows). Throw a named error and
  catch only that.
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
- **Bet slips: later steps.** Built 2026-11-27 (Done below). Open: review the safer/riskier split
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
  First and second passes done 2026-11-24 (see Done); the `ui-review` skill checks the rest.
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

## Done

- 2026-12-01: A `new-event` skill replaces the README checklist: rules and config from sources, the
  research scripts in order, ratings, the poller's cron months, the first snapshot and tag, docs and
  routines (`.claude/skills/new-event/SKILL.md`).
- 2026-12-01: No event id in code: the poller picks the event whose window is open today from the
  event configs (`scripts/event-window.ts` without an id, `activeEvent`; `poll.yml` has an optional
  event input instead of `EVENT_ID`), a test fails when the poll cron's months miss an event's
  window, and `research/import-match-history.ts` reads every event's map pool. The changed loop was
  run end to end in a throwaway clone against a local origin (event by date, a real result logged
  and pushed; no window open: the chain ends; a forced event).
- 2026-12-01: Stage tags carry the event id (`<event-id>/stage1-start`) unless the event config sets
  `stageTagPrefix` (PGL Singapore 2026: "", so `stage3-start` and `playoffs-start` keep their
  names). Tested against a throwaway origin, and the real poller in a copy set `stage3-start` on a
  seeded Stage 3 as before.
- 2026-12-01: `CLAUDE.md` (loaded in every session) from about 12 KB to 8 KB: the script list moved to
  `docs/scripts.md`, with a test that every script in `scripts/` is described there.
- 2026-12-01: Catch-all error handlers replaced by named errors: `PairingError` (the Valve rules
  cannot pair a round; `engine/swiss/pairing.ts`) in `engine/simulate-swiss.ts` and
  `scripts/lib/log-results.ts`, `UnknownMapError` (a decider outside the pool;
  `scripts/lib/liquipedia-results.ts`). Anything else now surfaces. Stage 1 and 2 replays and the
  Stage 2 simulation are identical before and after.
- 2026-12-01: The Stop hook deletes per-session state files older than a week in the git-ignored
  .claude/state folder (`.claude/hooks/stop-check.ts`).
- 2026-12-01: Coverage measured (`npm run coverage`, `@vitest/coverage-v8`): `engine/veto.ts` 95% of
  lines, `engine/series.ts` 99%, `engine/swiss/pairing.ts` 94% (through the Swiss, veto and series
  tests: no gap), `scripts/lib/log-results.ts` 0% → 16% with tests for the playoff bracket placement
  (slots, a Bo5 final shown at 2-0 held, later rounds held, unknown pairs). All code: 41% of lines,
  most of the rest being command-line scripts and I/O run by the flow checks.
- 2026-12-01: The checkup's doc checks are mechanical: tests fail when `package.json` and the
  dependency table in `docs/core/engineering.md` disagree (`playwright` added there) or when the
  skills and agents in `CLAUDE.md` differ from the folders (`scripts/lib/doc-checks.ts`);
  `scripts/check-docs.ts` lists routines whose dates are all past for the `cleanup` skill.
- 2026-12-01: A stage left unfinished after its dates is no longer dropped. The poller read a stage
  only from the day before its start to the day after its end, so a result still missing after that
  (poller down, Liquipedia late) would never be logged, its teams never advanced and the playoffs
  never polled. An unfinished stage (Swiss or playoffs) now stays in play up to 7 days after its end,
  a stage that finished late still advances, and the poller's status file (`sync-status.json`) says
  when a stage is polled late (`scripts/lib/pick-stage.ts`; tests over the real calendar; the real poller run in a copy of the
  repo with the clock set to Dec 8 polled Stage 3 late and flagged it, and went idle on Dec 14).
- 2026-12-01: "Safe to merge a poller PR now?" is a script: `scripts/merge-window.ts <event>` reads
  the running stage's Liquipedia page and lists live matches and kickoffs within 20 minutes
  (`scripts/lib/merge-window.ts`, tested; checked live during Stage 2 round 5).
- 2026-12-01: The session start lists worktrees and local branches whose work is merged (remote
  branch gone after a squash merge, or a pushed branch that is an ancestor of main;
  `scripts/lib/merged-branches.ts`) and asks to offer removing them.
- 2026-12-01: Git settings and cleanup (user's yes): squash merges only (one conventional commit per
  PR; stacked PRs are rebased onto main after their base merges, `docs/automation.md`), a ruleset
  that forbids force pushes to and deletion of main (no bypass; ordinary pushes unaffected), and a
  light check on every push to main (`guard.yml` also runs `npm run validate`). 15 merged local
  branches and the `cs2-lab-v03` worktree removed; remote branches were already deleted on merge.
- 2026-12-01: History guard: no saved snapshot edited, renamed or deleted, no result removed
  (`scripts/lib/history-guard.ts`). Runs in `.github/workflows/guard.yml` on every pull request and
  push to main, in the poller before each commit (its pushes start no workflows) and in
  `npm run validate` on uncommitted data. Checked against all 96 data commits in the history (none
  flagged), and shown to block an edited snapshot (validate), a deleted one (the real poller refused
  to commit) and a bad commit (each base the workflow picks).
- 2026-12-01: The poller's stage choice (`pickStage`: Swiss → Swiss → playoffs by date, or a forced
  stage) moved to `scripts/lib/pick-stage.ts` with its state passed in, and tested over the real
  PGL Singapore calendar: Stage 2's last day, the move to Stage 3, the Dec 7-8 gap, the playoffs
  Dec 9-14 until the final, forced stages. Found one gap on the way (open item above).
- 2026-12-01: The poller sets `<stage>-start` on the commit that seeded each stage (the one that
  first added its round 1 snapshot), annotated, never moved, retried by every check until it is set
  (`scripts/lib/stage-tags.ts`; tests against a throwaway origin, and the real poller run end to end
  in a copy of the repo against a local origin). Golden rule 7 no longer depends on someone
  remembering.
- 2026-12-01: Playoffs review scheduled: a one-time routine on Dec 14, 18:00 UTC (20:00 Riga), the
  day after the final. It checks that all 8 playoff matches are in, scores the playoffs, writes
  lessons and a look back over the whole event, and opens a capped model PR only if a lesson points
  at a parameter (`docs/automation.md`). `scripts/check-playoff-flow.ts` now also runs
  `score-stage.ts` on the finished made-up bracket, so the routine's first step is tested.
- 2026-12-01: `log-odds` takes each match's kickoff from the Liquipedia stage page instead of
  CSGOEmpire (`--starts` removed; `--kickoffs` refreshes a logged round). Stage 2's stored kickoffs
  were corrected from Liquipedia: in round 5, two pairs' times had been swapped. No slip changed:
  every reading was before its match's real kickoff.
- 2026-11-30: The poller saves each Bo3/Bo5's decider (`decider` in `results.json`, Liquipedia's
  last map slot), also when a 2-0 left it unplayed, and adds it to results logged before. Bans and
  who picked are not on Liquipedia.

- 2026-11-29: Model v0.4.0, the official model for Stage 3 and the playoffs: v0.3's rating build
  plus form since the VRS date (k 16) and round margins. History backtests: series Brier 0.295
  against v0.2.0's 0.303, maps 0.278 against 0.283; Major replays level (0.2224 against 0.2223 over
  54 matches; Stage 1 worse, Stage 2 better). `scripts/backtest.ts --series` (whole series with the veto) and `--v04`.
- 2026-11-29: Model v0.3.0, scored alongside v0.4.0 and v0.2.0 in Stage 3 and the playoffs (v0.2.0 stays the
  official model: v0.3.0 is level with it, not better). Map offsets come from per-map team histories (24 teams, 1,615 maps, HLTV,
  2026-08-21 to 2026-11-21) weighted by recency (half-life 45 days), opponent strength (VRS),
  LAN (online maps 0.5) and lineup (maps before the current lineup 0.5); no cold-start penalty.
  Replays: Stage 1 Brier 0.238 (v0.2.0 0.241), Stage 2 0.196 (0.193); the map backtest calls the
  four parts about neutral. New: rating sets (one ratings file per way of rating teams),
  `scripts/backtest.ts`, `scripts/research/import-match-history.ts`.

- 2026-11-28: The nightly research refresh checks news only (stand-ins, roster changes, visas,
  illness); storylines from previews are dropped. They were pundit opinions that nothing reads (not
  the model, the site or the modifiers), one source per night, and the Stage 2 run missed half the
  teams. Unfilled "Storylines: to be added" lines removed from the team files.
- 2026-11-28: Stage 2 storylines checked (the research refresh of 2026-11-27, one source: Strafe's
  Stage 2 Pick'Em guide). 7 teams covered; MIBR was not in the guide, so its note says so; NIP,
  FlyQuest, Lynn Vision and Imperial added by hand from the same guide; NAVI's "highest-ranked"
  names no ranking (by VRS, FUT is #8 and NAVI #13), noted in its file. Team notes only: the model
  and site never read them.
- 2026-11-27: Finished stage polish (user): the status bar reads "Final · Results are final and the
  odds are locked" with the lock time to the nearest quarter hour; the page title drops
  "Finished"; the team panel says "Live rating" and, instead of 100% and dashes, shows the team's
  3-0 / Advance / 0-3 odds from before round 1, coloured by what it meant for the team (3-0 and Advance green ✓ or red ✗; 0-3 red ✗ when it happened, grey when avoided).
- 2026-11-27: A finished stage with locked odds no longer simulates: its table comes from the real
  results and the locked snapshot. Its status bar says "Final" with the lock time (it said "Live"
  for two days after the stage), the bracket key drops the what-if hint, and the team panel labels the rating "now" (the only live number there).
- 2026-11-27: A finished Swiss stage's page locks its odds table: Playoffs and Title show the
  values from the moment the stage ended (the next stage's round 1 snapshot, in the finished
  stage's own model version; Stage 1: v0.1), under "Odds when Stage 1 ended (locked)" with a link to
  the live stage (user's idea). Without that snapshot the page stays live.
- 2026-11-27: Bet slips from Stage 2 (`engine/bet-slips.ts`, `scripts/build-slips.ts`, frozen
  batches in `slips.json`, a slips block per round on the Market odds page). Safer slip: High/Medium
  value picks the model expects to win (chance 50% or more, user's choice 2026-11-27); riskier slip:
  the rest (value underdogs, Low picks at a cautious chance halfway to the market); extra slip for
  overflow; at most 4 picks each; a pick only goes in while it has value at the odds used.
  `log-odds --starts` stores each kickoff, and each reading is a batch of the picks read before
  their match starts. Real payouts come from the local odds through the dev server only; a built
  site shows margin-free odds. Slip rule per stage in `marketRule.slips` (none for Stage 1).
- 2026-11-27: Value-pick rule stored per stage (`marketRule` in the event config, with an optional
  note shown above the stage's record); Stage 1 frozen at +5 pp, skip little data, and labelled
  "Stage 1 used Model v0.1 (value-pick rule)". `npm run validate` refuses a stage with odds but no
  rule. Stage 1 pick review (16 picks, 8-8, +3.06 units at margin-free odds; model and market Brier
  level at 0.247 and 0.249 over 33 matches): 3 pp 9-9 +2.56, 8 pp 4-5 −0.35, 10 pp 1-3 −2.22; no
  variant clearly better on 16 picks, so Stage 2 keeps the same rule.
- 2026-11-27: Snapshots save each match's map chances per map slot (`maps`), for scoring map
  guesses on the Track record page from Stage 2 on. Match and team odds unchanged.
- 2026-11-26: Track record page names each stage's model version next to its title and, from
  Stage 2, adds a "New model vs old" table: the official version and the one scored alongside on the
  same matches (Brier, favourite won, Bo1 map guessed from the saved map chances).
- 2026-11-26: Announced Swiss draws. The poller stores each round's full draw (round 2 on) in
  `draw.json` in the event folder; the Stage, Pick'Em and Playoffs pages and `simulate.ts` use it for
  the current round, so a Valve draw that differs from the engine's pairing shows the right pairs.
  A round's snapshot waits for the full draw, and if the page never lists it before the round's first
  results, it is saved just before they are written (the results' pairs complete the draw).
- 2026-11-26: Stage 1 replay with all of round 4 (30 matches;
  `scripts/replay-stage.ts pgl-major-singapore-2026 stage-1 0.1.0 0.2.0`, run 2026-11-26 on main
  a209137): maps actually played got 24.8% (v0.1.0: 10.1%), Bo1 top map 10/20 (2/20), Brier 0.227
  (0.233), hits 18/30 (19/30). Same picture as the 26-match replay v0.2.0 was chosen on
  (`docs/model.md`).
- 2026-11-26: The poller saves CT/T regulation rounds and team A's first side per map
  (`maps[].sides` in `results.json`, from Liquipedia's half scores) for later use (round markets,
  side strength); the model does not read them yet.
- 2026-11-26: Model v0.2.0 for Stage 2 on (Stage 1 stays v0.1.0, which is scored alongside from
  Stage 2): the veto uses each team's real ban and pick shares from HLTV (`data/teams/vetoes/`, 31
  teams, window ending before Stage 1). Stage 1 replay: maps actually played got 24.6% (v0.1.0:
  10.0%, random 14%), Bo1 top map 10/20 (2/20), Brier 0.242 (0.249). Model versions per stage, the
  alongside snapshots and `replay-stage.ts` came with it. Confidence labels unchanged: 26 matches are
  too few to retune them (Medium 4/11 hits, Low 8/12).
- 2026-11-26: Research refresh checked after its first run with the reworked prompt (2026-11-25):
  all 22 teams, 24 searches, about a minute; no news after the team files' dates, nothing changed.
- 2026-11-26: Bracket marks the selected team with a soft orange row background (no underline),
  so short names (CW) stand out too; a what-if win has a dashed orange outline instead of the tint.
- 2026-11-26: Probabilities table marks finished teams: a team with enough wins to advance has a
  bold name and Advance chance, an eliminated team's row is grey. Other Advance chances are no
  longer bold.
- 2026-11-25: Exact match odds. Each upcoming match's chance is now computed exactly over every
  possible veto instead of counted from 12,000 runs, and announced pairings in another order are
  simulated in the rules' order. The Stage page, snapshots and `status.md` now show the same numbers
  (R4 had Wildcard 66.4% in the snapshot vs 66.7% on the Stage page; exact: 66.1%).
- 2026-11-25: Market odds: the site no longer names the bookmaker (prices are labelled "pre-match"
  or "closing avg"), and `log-odds` also saves the decimal odds to a git-ignored local file for real
  bet slip payouts (never committed or published).
- 2026-11-25: Market odds page: the Pick column is now "Value pick", with one plain line saying a
  value pick can be the underdog (picked for the price, not because it is expected to win), and the
  record adds Units: the profit from 1 unit on every pick at the margin-free odds. No pick changed.
- 2026-11-25: Market odds page: the source note under the rounds is gone (each round still names
  its source in its heading).
- 2026-11-25: Team panel outlook (3-0, Advance, 0-3): each label and number is centred in its
  third instead of left-aligned.
- 2026-11-25: Below 1024 px the team panel keeps its desktop width (340 px per column) and is
  centred above the bracket and table, so its text never stretches across the page. Its two
  columns (768-1023 px) are 64 px apart, so match history reads as a separate section.
- 2026-11-25: Stage page spacing: from 1280 px a wider gap (80 px) between the Probabilities table and the team
  panel, with a narrower team-name column; at 768-1023 px, where the panel sits above the table, it
  uses two columns (match history on the right), so it is about 40% shorter and its tables don't
  stretch.
- 2026-11-25: Team panel keeps one shape for every team: the next match is the last row of "This
  stage" (marked NEXT, with its format) instead of a separate block, and thin lines separate the
  sections.
- 2026-11-25: While a simulation runs, predicted numbers stay orange and pulse instead of turning
  grey (grey with reduced motion); the snake border around the bracket is gone (user: too much).
- 2026-11-25: Stage page loading indicator: while a simulation runs, an orange segment circles the
  Swiss bracket (a faint outline only with reduced motion).
- 2026-11-25: Stage page: "Simulating changes…" moved from under the dates to the right end of the
  bracket legend, with its space kept while idle, so the page no longer jumps on a what-if click.
- 2026-11-25: Playoffs header shows only the dates (and the played count once seeded), not the
  match formats.
- 2026-11-25: One page frame for every page (`components/Page.tsx`): the same title block, gaps
  and subtitle width everywhere (Playoffs and Pick'Em had tighter headers, root gaps ranged
  24-40 px). A test fails if a page writes its own `<h1>` again. The page no longer jumps sideways
  between short and long pages (`scrollbar-gutter: stable`). Playoffs: no "Soon" line.
- 2026-11-25: Stages that have not started (Stage 2, Stage 3) show their dates and "Soon" instead
  of a seeding note and "Planned". The playoffs page shows "Soon" under its dates and no longer
  has the "playoff seeds are set when…" paragraph.
- 2026-11-25: Swiss bracket restyle (user's reference brackets): each record group is one panel
  with a header strip (record, BO1/BO3, tag) and match cards; empty groups show faint slots instead
  of dashed outlines. Every group gets the same short arrow pair (winners up-right, losers down-right)
  instead of bent lines of different lengths. Advanced/Eliminated boxes get a soft green/red fill
  (`win-soft` / `loss-soft`). Short names with 20 px logos make the bracket 1220 px wide (was 1332).
  No new dependencies.
- 2026-11-25: Probabilities table fits its column at every width: it switches to short names (NIP)
  by its own width (a container query) instead of the window's, which fixes it running under the
  team panel at 1024-1070 px and a sideways page scroll at 640-680 px. The UI audit now also
  measures 1024 px and fails on a table wider than its box (planted-problem test added).
- 2026-11-25: Stage page selection and marks: no team is selected when a stage opens (a short hint
  instead of the team panel); clicking the selected team again, or the ✕ on the panel, clears it.
  Shorter bracket legend (62% and W* only). Pick marks on finished matches in softer green/red, and
  close calls under 55% now get ✓/✗ too instead of grey (bracket and team panel).
- 2026-11-25: Nightly research refresh reworked: it ran 2 searches in 25 s and still reported "all 16
  teams checked". Now one search per team still in the event or entering the next stage, follow-up
  only on leads, an honest "N of N" count, and storylines from previews the night before Stage 2
  and Stage 3. `biome.json` migrated (`preset`); the setup prompt is marked as historical.
- 2026-11-24: Match confidence is low whenever a team has little tier-1 data (GOSH vs Chinggis said
  medium while the Market odds page skipped it for little data).
- 2026-11-21: Stage 1 ready: Swiss engine with Valve pairing, ratings from VRS and map stats, 32 team
  notes, round 1 snapshot, site v1, hooks, skills and cloud routines.
- 2026-11-22: Repo public, README and licences; self-chaining GitHub Actions poller kept alive for the
  whole event window (PRs #13, #14).
- 2026-11-22/23: Playoffs: engine with Bo5 final and third place (#15), whole-event title odds (#16),
  bracket poller, advance and snapshots (#17), playoffs page (#18).
- 2026-11-23: `simulate.ts` prints playoff odds; this roadmap; docs checks (a path test in
  `npm run check`, a weekly docs checkup in the cleanup routine, findings shown at session start).
- 2026-11-23: Swiss flow check (`check-swiss-flow.ts`: Stage 1 → 2 → 3 → playoffs seeded on made-up
  pages through the poller's own code). It found that a part-played round stopped the poller (the
  played matches were missing from the announced pairings); fixed in the engine.
- 2026-11-23: Methodology page (`#/methodology`): data sources, the poller, ratings, veto, what each
  percentage means, scoring against the market, limits. Parameter values come from `params.json`.
- 2026-11-23: Automatic market odds (closing lines from OddsPapi's free plan) in the poller, off until
  a key is set. Compared first, from each provider's own pages read on 2026-11-23:
  [odds-api.io](https://odds-api.io/pricing) (new free keys paused, from £49/month),
  [The Odds API](https://the-odds-api.com/sports-odds-data/sports-apis.html) (no CS2),
  [PandaScore](https://www.pandascore.co/odds) (odds by sales contact, own model),
  [esportsodds.gg](https://esportsodds.gg/) (current data $99/month), [cs2-api.org](https://cs2-api.org/)
  and Polymarket (prediction-market prices; no per-match markets for this Major).
- 2026-11-23: Market odds switched on for PGL Singapore: OddsPapi tournament 51216, market 171,
  Pinnacle closing line (the only bookmaker the free historical endpoint returned in a test on PGL
  Cluj-Napoca 2026). Stage 1 round 1 stays the hand-collected OddsPortal set.
- 2026-11-23: Pick'Em page (`#/pickem/<stage>`): in-game style picks for each Swiss stage (3-0,
  3-1/3-2, 0-3) and the playoff bracket, the chance your picks pass from the simulation, the model's
  own picks, live right/wrong marks; saved in the browser. Market odds next to the model's in the
  team panel and on hover in the bracket. The site keeps finished simulations in the browser (keyed by
  their input and the engine's source), so unchanged pages show final odds at once; a quick first
  pass shows in grey.
- 2026-11-24: Stage page readability: model's pick marked on finished matches (green ✓ won, red
  crossed out lost, grey under 55%), team short names from Liquipedia in the team panel
  (`research/short-names.ts`), a cleaner team panel (no "Why", no seed swap), each team's change since
  round 1 in the Probabilities table, a shorter bracket legend, `ui-review` skill, a light/dark
  switch in the nav (follows the system until the viewer picks; saved in the browser).
- 2026-11-24: Market odds page (`#/market/<stage>`): the model against CSGOEmpire's margin-free odds,
  one tab per stage and a folding section per round; picks follow a fixed rule (an edge of 5 points
  or more, none with little tier-1 data). `scripts/log-odds.ts`, `log-odds` skill,
  `bookmaker-odds.json` backfilled for Stage 1 rounds 1-3.
- 2026-11-24: Team logos next to team names in tables, brackets, Pick'Em and the team panel, light
  and dark versions (`research/team-logos.ts`, Liquipedia team templates); GOSH and THE ONE show
  their Major logos.
- 2026-11-24: Stage page second pass: the bracket takes the full width (Probabilities and the team
  panel side by side below it), roomier match cards, green winner / red loser arrows (dashed until
  a group is played), advanced and eliminated boxes in rounds 4-5; Probabilities table with
  "Record", change since round 1 on 3-0 and 0-3, the Bo5 note on hover; team panel "Match history"
  (90-day W-L in colour), a little-data note only when a team really has little tier-1 data; Market
  odds sorted by confidence with its own column.
- 2026-11-24: UI checks by measurement and fresh eyes: `npm run ui-audit` (Playwright: every page at
  desktop and 375 px, light and dark; console errors, page scroll, cut-off text, overlaps, WCAG AA
  contrast) in CI with screenshots as an artifact, its own tests on planted problems, the
  `ui-reviewer` agent for layout changes only (the `ui-review` skill picks light or full), golden
  rule 14, and a Stop hook that runs the audit itself when site code changed. Light
  `ink-3` and `accent` and dark `ink-3` darkened/lightened slightly to pass AA contrast. The first
  fresh-eyes review found 27 issues on the Stage and Market pages; 22 fixed (stale match-history
  row, header alignment, impossible outcomes as "–", phone fit and tap targets, legend), and the
  audit's scroll-box check fixed the Track record and Methodology tables on phones.
- 2026-11-24: Market odds intro cut to one line ("The model against a bookmaker."); the pick rule
  and what Market % means moved to hovers on the Pick and Market headers.
- 2026-11-24: One market price per match on the site: CSGOEmpire where it was read before the
  round, otherwise OddsPortal's closing line, with the source named (team panel, bracket hover,
  Market odds rounds). The Stage page no longer shows "–" for the round being played when CSGOEmpire
  was logged, and Market odds rounds fill from OddsPortal when nobody had time for CSGOEmpire.
- 2026-11-24: Parallel chats: golden rule 13 (one folder, one chat; others in their own worktree)
  and a session-start warning when the folder already has uncommitted changes. Round 3's HEROIC vs
  M80 odds checked (veto, not a bug); underdog bias and round markets added as open items.
