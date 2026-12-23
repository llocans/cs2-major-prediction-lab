# Roadmap archive

Finished work, moved out of `docs/roadmap.md` so the open list stays short (it is read by every
session that plans work and by the weekly cleanup). Newest first. Nothing here is a to-do.

## Done

- 2026-12-23: Odds before every round without the user, their Chrome or their Mac. The poller reads
  Pinnacle's odds from OddsPapi once a round's prediction is saved and an hour before its first kickoff, builds the
  bet slips, falls back to two other bookmakers, finds the event's OddsPapi id itself and stays inside
  the free plan's 250 requests a month (`docs/sources.md`, "Bookmaker odds"). A closing line shown for a
  missing price is now labelled "closing", not "pre-match".
- 2026-12-23: Accuracy and Track record at a glance, the user's picks 1B and 2B. An opened Accuracy stage
  marks each favourite's % with ✓ or ✗ as the brackets do, and an upset's card has a red outline. On Track
  record below 1024 px the squares are 14 px on two lines (were 7 px on a phone, 4 px on a tablet), with
  the count beside the stage's name.
- 2026-12-23: The keyboard ring of the rows on Track record and Accuracy is drawn inside the row, as
  they ask: the site-wide rule is in the base layer now, so a class can move it.
- 2026-12-23: The switch: the A2 multi-event site replaced the old one on main, on the user's go. The old
  site is the tag `pre-a2`. `feat/a2-site` is gone from the workflows.
- 2026-12-22: Dark theme: an upset's match square has the small ✗ too. With green blindness its red and
  the green of a win are nearly the same shade (0.034 apart in OKLab, our limit is 0.08).
- 2026-12-22: Light theme colours, the user's pick D ("Chips"). A deeper green, red and orange with no
  grey mixed in, brighter bars, squares and arrows, and each finished match's % on a tinted chip. The
  match squares differ in shape too: a close loss is pale with an edge, an upset has a small ✗. A test
  fails when a status colour gets too grey or too close to another (`site/src/lib/colours.test.ts`).
- 2026-12-22: A finished stage's table shows the AI's chances saved before its first match and how
  each team finished, as the playoffs' does, instead of 100% and 0%. The odds locked at its end
  (Playoffs, Title) are off the page.
- 2026-12-22: Background levels, the user's pick B ("Steps"). Page, panel and box, each lighter than
  what it sits on, in both themes and on every page (`docs/core/design.md`, "Background levels"). The
  audit fails on a wrong level or a step too small to see, and now reads see-through and `oklab()`
  colours, so text on a chip, a hovered row or a veil is measured as drawn.
- 2026-12-22: Market odds: the coloured words (value picks, slips, "won +0.6", "+63% return") are
  semi-bold like the coloured numbers elsewhere; at normal weight their green and red were hard to see.
- 2026-12-22: Market odds: a lost pick has its ✗ and no line through it, as in the brackets; the picks in
  a slip have ✓ or ✗ too.
- 2026-12-22: Easier for newcomers, the user's picks from the first-time visitor review. Home's top
  says what the site does, gives the hit rate over all matches and leads to how the AI did at the last
  event; its value picks say what a pick is; finished playoffs show the chances from before them and
  how far each team went; a wrong call has a ✗ and no line through its %.
- 2026-12-22: Event pages load faster. An event's snapshots, odds and slips are one download instead
  of about 50, and the footer no longer jumps while they load: on a slowed-down phone the content
  shows after 1.8 s instead of 3.0 s.
- 2026-12-22: Two of the user's picks on empty space. Home from 768 to 1279 px: Live and Finished
  stacked beside a longer Upcoming (variant C on `#/lab`). An announced event's page: the
  Predictions card is as high as Format beside it (up to 346 px were empty under it).
- 2026-12-22: Forfeits on the new site (`feat/a2-site`). Every score comes from `seriesScore` and
  `scoreFor` (`engine/market-picks.ts`), so a forfeit reads W-FF in both brackets, a team's panel,
  Market odds and the champion card. It decides who goes on, and is left out of the squares, counts,
  picks and calibration; an opened Accuracy stage says how many there were. Shown by a fictional
  finished event, `fixture-forfeits-2026` (`vite --mode states`). The audit no longer measures an
  event's page before its files have loaded.
- 2026-12-22: UI quality tools on `feat/a2-site`. A variants page (`#/lab`, preview-states build only)
  shows versions of a section side by side; click tests of what-if, menus, team panel and theme in
  the development build (`site/tests/`), failing on React warnings; a text and spacing scale
  (`docs/core/design.md`, "Sizes") that new code must use, today's exceptions listed per file; the
  audit measures empty height too. Fixed with it: the empty block in the team panel's Map strength
  card, a timeline label running into the chips below it on an announced event's page, the Live
  label's contrast on a hovered Track record row.
- 2026-12-22: The UI audit measures six pages at once (as many as the machine has cores, at most
  six) and makes its two builds together: 43 s instead of 105 s on the Mac for 42 pages x 3 widths x
  2 themes. The report came out identical to the one-at-a-time run, also with four faults put in on
  purpose (an empty gap, low contrast, cut-off text, a console error: 17 failures in both).
- 2026-12-22: How ratings start at the next event (user: carry on). Model 0.5.0 starts each known team from
  its last Major rating (`ratingStart.carryFrom`, `docs/model.md`); PGL Bucharest is drafted and
  rehearsed with it (`scripts/rehearse-event.ts`). Not in use until the event is set up.
- 2026-12-22: Forfeits. The poller and `log-result.ts` record a match or map won by forfeit and an
  overturned result, so a stage no longer stalls on one; they move no rating and are not scored
  (`docs/model.md`, "Forfeits"; shapes in `scripts/lib/forfeits.test.ts`).
- 2026-12-22: A second event cannot touch a finished one: match ids start with the event id, each
  rating set belongs to one event, team forms live per event (`docs/model.md`).
- 2026-12-22: Setup review, step 1: the hooks look at the right folder. In sessions started in a
  worktree every hook looked at the main folder: the Stop hooks checked nothing there, and saved
  snapshots could be edited in another worktree. The edit hooks now judge a file by its own checkout
  and the Stop hooks by the session's (`.claude/hooks/checkout.ts`, with tests); an audit that runs
  out of time is reported as a timeout, not as a UI failure. The research, results, review, cleanup
  and new-event skills start when the user asks in plain words; the `coordinator` skill never clears
  the chat while an answer is awaited, and has a brief template and a plan-review prompt; the
  `reviewer` agent diffs against the PR's real base. The roadmap was reordered.
- 2026-12-22: Closed with the event (roadmap): the playoff stage by date (the poller picked it and
  logged all 8 results, Dec 10-13), and the cold-start penalty decided for v0.3 (it scored worse in the
  tests and was left out, `docs/model.md`).
- 2026-12-14: LPDB access dropped (user, 2026-12-14): the API page offers an Enterprise plan at
  custom pricing; backtests on past Majors use free data instead (`docs/sources.md`).
- 2026-12-14: The main chat no longer compacts (user, 2026-12-14). It keeps its state in
  `coordinator.md` (.claude/state, git-ignored), checks its context after each turn and clears
  itself at 40%; the session start prints the state again (`coordinator` skill).
- 2026-12-14: A2 review round 6 (`docs/visual-upgrade-plan.md`, "Review round 6"): the hero photo no
  longer zooms in on wide screens, a solid black header line, each fact once on home (countdown on
  the season tile only), the Live card and value picks picked from options, two more real 2027
  events, "AI's" in the hero stat, a cross-fade on the theme switch.
- 2026-12-14: Empty gaps measured, so they stop coming back in every review round. `npm run
  ui-audit` fails when two neighbours in a row sit at least 96 px and 25% of a box 400 px or wider
  apart, or a line runs over 85 characters, and boxes each one in red on a `-gaps.png` screenshot;
  charts opt out with `data-chart`, an agreed gap with `data-spread="<reason>"`. The first run on
  `feat/a2-site` found 747 failures (before boxes under 400 px, cards and table rows, were left
  out): the Accuracy and Track record rows' counts up to 903 px from their squares, section notes
  at the far right, list rows, the team panel, long notes. All fixed by grouping, to 0. The rule is in `docs/core/design.md` ("Space"); the `ui-reviewer`
  agent and the `ui-review` skill check space first, with `design:design-critique` on full-page
  screenshots for layout changes.
- 2026-12-14: A2 review round 5 (`docs/visual-upgrade-plan.md`, "Review round 5"): the hero "AI vs
  MARKET", the header's bottom line back, round 4's leftovers, and value picks closing the home
  page (picked from options).
- 2026-12-14: A2 review round 4 (`docs/visual-upgrade-plan.md`, "Review round 4"), picked by the
  user from options in the dev server: the hero "MODEL vs MARKET" over two lines, "70% of our 70%+
  favourites won" next to the matches predicted, art thumbnails and the winner's logo on finished
  cards, the gold champion card (compact) and podium metals. Built straight away: a draggable
  season row with edge arrows, an off-air Live card, three-line event cards, a two-line footer,
  shorter banner facts. "Our record" left the home page; no trophy images (no usable licence).
- 2026-12-14: A2 pre-switch on `feat/a2-site`: README and its screenshots rewritten for the
  multi-event site; the live stage box's "Live" (now the filled live badge) and "Next" labels keep
  4.5:1; the UI audit reads `color-mix` colours, which it had skipped, and also measures the
  preview states (event live, backtest, announced).
- 2026-12-14: A2 review rounds 2 and 3 (`docs/visual-upgrade-plan.md`, "Review round 2" to
  "Review round 3, step 1c"), picked by the user from options in the dev server: header B (tabs on
  the bar, the one-unit wordmark), event name B (series over edition), home A (the season row, then
  Live, Upcoming and Finished), grey grounds with the event's colour leading on its pages, the
  Teams top-three metals, tinted heading strips, brand A "Arena" (the % sight mark, the arena photo
  with scan lines), the hero line "Find the gap.", and the header sitting on the page's top image.
  Real announced events and art for them. The rules are in `docs/core/design.md` ("Brand",
  "Colours", "Images").
- 2026-12-14: Rating set 0.4 history before 29 Nov, for the A2 Teams page's rating moves and graph
  (user, 2026-12-13). `scripts/replay-ratings.ts` replayed the 0.4 prior through the 54 Stage 1-2
  results its first saved point had applied at once: 47 new points from 2026-11-21, marked
  `replay`; all 47 saved points and `current.json` reproduced exactly first.
- 2026-12-14: A2 visual upgrade, phases 0-13 built on `feat/a2-site` (not yet on main; what is left
  is in the roadmap, "Order of work"). Phase 13, the wrap-up: skills, agents and docs name the new routes
  and pages, and the plan has a "Switch checklist"; README text and screenshots wait for the user's
  UI changes. The record of how it was decided and built, as it stood in the roadmap:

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

  Decided so far: direction is mockup "A" toned down ("A2"; the first "A" tried too hard), the
  season timeline from mockup "B" is kept for later, and nothing changes on the live site during the
  Major. The `frontend-design` plugin (Anthropic) is optional: written design guidance only, it
  cannot make images; not installed as of 2026-12-09.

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
- 2026-12-06: Calibration re-fit and veto re-test after Stage 3: no change, no new version. Re-fit
  on all 99 Swiss matches (one factor k on the log-odds, maximum likelihood, profile-likelihood 95%
  range, v0.4.0 replays): Stage 3 0.57 (0.00-1.39), all 99 0.92 (0.29-1.61), Bo3s 0.65
  (0.00-1.39), Bo1s 2.07 (0.55-3.95); every range includes 1. The four veto candidates of
  2026-12-01 replayed with Stage 3's 33 Bo3 deciders: Bo3 maps v0.4.0 53.3%, candidates 53.1-53.3%
  (Stages 1-3 pooled 54.2% vs 54.1-54.2%), Brier tied or worse. Details in the event's
  `accuracy.md` (Stage 3 lessons).
- 2026-12-06: First automatic `playoffs-start` tag verified: it sits on poller commit 4202bd5
  ("Stage 3 finished, 8 teams moved to Playoffs"), which saved `playoffs-r1.json` (v0.4.0) and the
  `alongside/` round 1 snapshots for 0.1.0, 0.2.0 and 0.3.0. Both stage tags have now worked live.
- 2026-12-05: The status bar's "No update for …" Problem also says when the next check comes
  (user): "Next check in about X min", on the poller's 15-minute beat from its last check, like a
  failed check's retry line.
- 2026-12-04: Playoffs Probabilities show the change since the playoffs began (user): a small +/−
  next to Semis, Final, Title and 3rd, against the playoffs' round 1 snapshot (saved when the seeds
  are set, never edited), like the Stage tables. Nothing shows until that snapshot exists.
- 2026-12-04: Market odds scoreboard shows the slips' return (user): the Slips cell reads slips won
  of played, then the return over the stakes (1 unit a slip, green or red), then how many are still
  to play. Before, slip units showed only on each slip inside a round.
- 2026-12-03: README rewritten for public readers (user): short pitch, dark-mode screenshots
  (`scripts/readme-screenshots.ts` refreshes them into `docs/images/`), a Mermaid data-flow diagram,
  engineering highlights and tech stack; long rule text moved out to the docs it links.
- 2026-12-03: Market odds page, second pass (user, picked from previews). The value pick line is
  gone; the stage numbers are a scoreboard (Picks 3 – 5 with won in green and lost in red, Units
  with the return over the stakes in green or red, Slips won), centred between thin rules, no
  boxes. The slips block is "Bet slip combos" with SAFER / RISKY in small caps, roomier rows, and
  no odds footnote (the margin-free note moved to the odds tooltip).
- 2026-12-03: Market odds page redone (user: too long, too many numbers, not intuitive). One line
  says what a value pick is; the stage shows three big numbers (picks won–lost, units, slips won)
  instead of the stats strip, the by-reason line, the slip split and the "How to read this" fold.
  A tap on a picked match (▸) opens its reasons as tags with points: coloured for parts adding 3+
  points toward the pick, strongest first, grey for parts taking 3+ away, worded the other way
  round. Picked by the user from previews of placement (row under the match) and look (tags over a
  list, bars or a sentence). A pick's reason is now the part that adds the most, not the first
  layer that clears the edge.
- 2026-12-03: Why the model differs from the market (user: the model should not follow the market;
  its disagreement is the point, so make the reasons visible and test them). Every saved prediction
  is split into parts, pre-event rating → this event's results → maps → news
  (`engine/gap-parts.ts`, `scripts/gap-parts.ts`, `gap-parts.json`), rebuilt from the snapshot's own
  inputs and checked to equal its chance (Stage 1 rounds 1-4 cannot be: older code). Each pick on the
  Market odds page shows its chance part by part with the part that made it in bold, the stage shows
  picks by reason, and `score-stage.ts` adds a "value picks by reason" table for `review-stage`.
  The poller splits each new snapshot; `log-odds.ts` splits before building slips. Step 3 (a pick
  rule by reason) stays open in `docs/roadmap.md`.
- 2026-12-02: Two ideas from a review of cs2pickems.com (user; a friend's Pick'Em simulator that fits
  ratings to Pinnacle closing prices) built and tested; neither earned a version (branch
  `feat/model-v0.5-day-form`, engine options off by default):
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
- 2026-12-02: Market odds automatic again. OddsPapi had re-listed PGL Singapore under tournament
  400014 (74 fixtures, Pinnacle price history for every match); our config pointed at 51216, which
  holds only 8 cancelled round 1 fixtures, so since 2026-11-24 closing lines were read from
  OddsPortal by hand (24 of 68 results). Found through cs2pickems.com's public data. Config fixed,
  `oddspapi-setup.ts` now also lists the tournaments of the next seven days' fixtures, and
  `scripts/backfill-market-odds.ts` filled every result without a benchmark once.

- 2026-12-01: The playoffs review routine ("CS2 lab: Playoffs review", Dec 14) no longer has the
  Google Calendar, Claude Docs and Claude Code Remote connectors it got by default; like the Stage
  1-3 review routines it now has none (user's OK, same day).
- 2026-12-01: Playoff bracket in the new bracket style (option C, picked by the user from three on
  the preview). Each match is a small panel naming it (Quarterfinal 1, Semifinal 2, Final, Third
  place) with its format, so no round labels above the columns, around the Swiss bracket's card:
  20 px logos, short names, score or chance, a dashed outline for a what-if win. "Simulating
  changes…" moved from the header to a reserved line above the bracket, as on the Stage page, with
  the what-if key and the reset; before seeding that line says which stage sets the seeds
  (`PlayoffBracket.tsx`, `PlayoffsPage.tsx`). The ui-reviewer's fixes: connectors on the card
  middle, even padding, room for the final's note always kept, match panels as groups rather than
  landmarks, and the idle `SimStatus` reserve takes no space under 640 px (it wrapped to a blank
  line there, on the Stage page too).
- 2026-12-01: Market pick rule and bet slips reviewed on Stages 1+2 (margin-free odds; script in
  the session, numbers from `stageMarketPicks`). Rule +5 pp, skip little data: 33 picks, 16-17,
  +6.8 units (Stage 1 +3.1, Stage 2 +3.8), about 21% return, but one bet's spread makes the 95% range
  about ±45 points, so it does not separate from zero. Thresholds: 3 pp 38 picks +8.1, 5 pp 33 +6.8,
  8 pp 21 +4.2, 10 pp 13 +1.1; edges over 10 pp did worst (5-8, +1.1). Bo3 picks went 1-4 in Stage 1
  but 4-4 (+2.1) in Stage 2, so Stage 1's gap was noise. By confidence: High 3-1 (+1.1), Medium 3-5
  (−0.3), Low 10-11 (+6.0). Not skipping little data would have added 5 picks (2-3, +4.1). Slips in
  Stage 2: safer 3 (1 won, −1.5), riskier 5 (1 won, +18.9 from one 3-leg hit). Nothing clearly
  beats the current rule on this sample, so the playoffs keep it (`marketRule` unchanged).
- 2026-12-01: Status bar for a late stage. A stage past its dates but not finished said "Stage
  finished. Results are final." It now says "Stage ended <date>, results still coming in" with the
  last check while the poller checks late (`LATE_DAYS`, 7 days), a Problem when those checks stop
  arriving, and "Automatic checks have stopped" after the late window (`site/src/lib/freshness.ts`).
- 2026-12-01: `status.md` no longer lags after a model change. With no new result, the poller
  commits `status.md` on its own when its stage, results, next matches (chances, confidence) or model
  version changed; the generated time, run count and the simulated advance and title odds are
  ignored, so simulation noise never makes a commit (`statusNeedsCommit`, `scripts/lib/status.ts`).
- 2026-12-01: Stage 2 reviewed (`data/events/pgl-major-singapore-2026/accuracy.md`): Brier 0.207
  against a coin flip's 0.250; the 60-70% band won 7 of 7 (Stage 1's 5 of 10 was noise); only
  FlyQuest started with a wide rating and caused no upset. Calibration re-fit on every Stage 2 match
  (one factor k on the log-odds, maximum likelihood, profile-likelihood 95% range): Stage 2 alone
  wants a sharper model (v0.4.0 k 3.7, 1.4-7.0; v0.2.0 3.4, 1.1-6.8), but Stage 1 alone (v0.4.0
  0.64, 0.01-2.1), Stages 1+2 (1.6, 0.5-2.9) and the series backtest (116 series, k 0.09,
  0.01-0.38) do not. The series backtest disagrees, so no change and no new model version; re-fit
  after Stage 3 (roadmap).
- 2026-12-01: First automatic stage tag verified: `stage3-start` sits on poller commit 9f0dfee
  ("Stage 2 finished, 8 teams moved to Stage 3"), which added `stage-3-r1.json` (v0.4.0) and the
  `alongside/` round 1 snapshots for 0.1.0, 0.2.0 and 0.3.0. Only the `playoffs-start` check is
  left (roadmap, "Still to check live").

- 2026-12-01: Methodology page rewritten short (user's choice from a live preview): one sentence,
  four steps, the data sources, four facts and the model versions (what each added, which stages
  use it, from the event config). Formulas, poller steps and limits live in `docs/model.md` only.

- 2026-12-01: Veto candidates tested; none beats v0.4.0, so none was released. `replay-stage.ts`
  got a "Bo3 maps" score: the mean chance the veto left each of a Bo3's three maps (both picks and
  the decider, from the results' `decider`) in the series, in any order (random 43%). v0.4.0:
  58.5% (Stage 1, 13 Bo3s) and 51.9% (Stage 2, 10). So the veto finds the right maps far better
  than chance; the "top guess claimed 39%, right 20%" finding was mostly slot order and Bo1
  deciders. Tested on v0.4.0 over Stage 1-2 replays (Brier S1/S2, Bo3 maps S1/S2; v0.4.0: 0.245/
  0.202, 58.5%/51.9%): map-strength uncertainty shrinking each map's advantage by
  rd²/(rd² + rd_map² + rd_map²) with rd 60/100/150 (0.245-0.247/0.202, 57.7-58.1%/52.1-52.9%);
  every team's average habit for teams without veto data at weight 0.5/0.9 (0.248-0.252/
  0.204-0.206, 57.5-58.0%/53.2-54.3%: better Stage 2 maps, worse odds); an unplayed map's ban share
  growing with the sample (0.245/0.202, 58.7%/51.7%); both veto role orders at 50% instead of the
  higher seed's choice (0.245/0.202, 58.6%/52.1%); combinations no better. Re-test after Stage 3
  with more Bo3 deciders. Earlier the same day a flatter veto (temperature 50-120) or lower habit
  weight also scored worse.

- 2026-12-01: Memory consolidated (the user's memory folder, with their OK): 19 files to 16; market
  odds memories merged and matching the docs (CSGOEmpire via `log-odds`, OddsPortal closing lines),
  the v0.3-named file replaced by a model-versions memory, finished plans dropped (they live here).
- 2026-12-01: The roadmap keeps open items only (about 630 lines → 210): the Done list and the
  finished v0.2-v0.4 upgrade plan moved here; the plan's open candidates and next steps stayed.
  Golden rule 11 and the skills point here for Done.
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
- 2026-11-24: Other free odds sources checked, none usable. Closing lines now come from
  OddsPapi (archive, 2026-12-02). For the record:
  [Kalshi](https://kalshi-public-docs.s3.amazonaws.com/Kalshi-Developer-Agreement.pdf) has a market
  for every game of this Major and a public API, but its Developer Agreement (v1.1, §3) limits the
  API to a member's own trading and forbids storing, sharing or benchmarking with its data;
  [OddiWire](https://oddiwire.com/docs.html) (free 100 calls/day) is one odds supplier's prices, drops
  a match once it finishes, and its terms do not say whether the prices may be shown; the
  [mwasoft CS2 API](https://www.producthunt.com/products/cs2-real-time-odds-api-by-mwasoft) gives its
  own model's odds, not a market. CSGOEmpire (the Market odds page) cannot be automated either:
  its terms forbid bots and scripts.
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

## Finished plans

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
