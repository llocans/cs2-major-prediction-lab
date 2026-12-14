# Visual upgrade: handoff plan

The build plan for the multi-event site in the "A2" look. Written 2026-12-11 from four batches of
mockups the user confirmed on a private design canvas (the user has the link; it is not in this
public repo). A fresh chat builds from this file, one phase and one PR at a time, starting after
the PGL Major final (Dec 13), on the `feat/a2-site` branch (see "Build phases"). Nothing here
changes the live site until the user switches it over.

Where the decisions came from: `docs/roadmap-archive.md`, Done 2026-12-14 (mockup batches 1-4, in
detail). This file is the short version to build from; when the two disagree, ask the user.

## Scope

- In: a dark A2 look on every page; a site that holds several events (home, event switcher, one
  URL space per event); an upcoming-event page; site-wide Teams (with a team panel), Track record
  and Methodology; an Accuracy tab per event with its stage-row detail view; phone layouts.
- Out (each has its own roadmap item): hosting (later, on the user's own domain), the Pick'Em
  rework ("Fix the Pick'Em page"), the season timeline, Market odds wording.

## Decided, and still open

- **Light theme: kept, soft tone, dark banners (user, 2026-12-11).** Both themes stay, with
  today's switch (system setting until the visitor picks one). Canvas row "Light theme": today's
  light colours (`#f5f4ef` ground) were too bright ("a flashbang"), so the light theme gets a
  softer, warmer ground; the "soft" tone was chosen over a darker "dim" one. Hero banners and the
  image band of event cards stay dark in both themes (option A, chosen over washing the image
  light): the art is made for a dark layer. Dark is the reference look; light follows it. Team
  logos use their light versions on light pages, as today. The light tokens are under "The look".
- **Title odds on the event overview: redesigned and kept (user, 2026-12-11).** The plain list was
  too bland. Chosen over three other options (a heat grid, the bracket with rings, a split
  "trophy" bar): "Who wins the Major?" across the full width under Next matches (details under
  Pages, event overview).
- **Upcoming banner and Track record graphs: picked (user, 2026-12-11).** Banner B (the event's
  photo across the whole banner) and graphs B (bars, and said-vs-won dots); details under Pages.
  The two detail views (`AccStageOpen`, `TrackEventOpen`) approved as drawn, same day.

## The look (A2)

Measured from the confirmed artboards. Phase 0 writes it into `docs/core/design.md`.

- **Ground and ink.** Page `#0e0f12`; panels `#16171b` (raised `#1a1b20`); lines `#22252a` /
  `#2b2e34`; ink `#ecebe6`, secondary `#c9cbd0` / `#9a9da4`, muted `#80848c`. Text keeps 4.5:1.
- **Colours with one meaning each.** Accent orange `#ff7a3d`: the model (predicted %, bars, the
  selected tab). Live red `#e5484d`: an event or stage that is on now (badge, banner line, dot).
  Finished green `#5fbf8a`: finished stages and events, wins, favourite won. Loss / upset
  `#e87a6a` and `#e5484d`; "lost a close one" `#8a4a44`. Calibration blue `#5f8fbf` (the calibration dots on Accuracy and Track record only).
  Upcoming: an outlined neutral badge, no colour of its own.
- **Light theme ("soft", chosen 2026-12-11).** Ground `#e7e4dc`; cards `#f0eee8` (a touch lighter
  than the ground); raised `#dcd8ce`; lines `#cdc9be` / `#c3bfb3`; ink `#15171b`, secondary
  `#2c3036` / `#3f434b` / `#4b4f56`, muted `#53575e`. Darker status colours: accent `#a63808`, live
  `#b3262b`, finished / win `#2a6248`, loss `#8f3328`. Every text colour keeps 4.5:1 on the ground,
  the cards and the raised boxes (measured). Banners and card image bands keep the dark look.
- **Event colour.** Each event has one colour (e.g. BLAST Malta `#9b7bff`) for its card's top
  line, its mark and its banner's bottom line when it is not live. Never for data.
- **Type.** Headings and big numbers: Barlow Condensed 600-800, upper case for headings. Text:
  IBM Plex Sans 400-600. Both SIL OFL, self-hosted (no Google Fonts call from the site). Numbers
  tabular.
- **Images.** Untouched generated images behind heroes and event cards, under a dark gradient
  layer and a grain texture. No filters (duotone, halftone, dither, scanlines were tried and
  dropped). No logos, text, Valve agents or maps in the art (`docs/art.md`).
- **Shapes.** Radius 2-6 px. No glow, no decorative shadows. Gradients only for the image layers
  and the thin fades that hint at sideways scrolling.
- **Team logos** keep today's rules. A faint, grey, oversized logo may sit behind a team card
  (Teams page only).
- The yellow "New" tags and "[placeholder]" brackets are mockup markers, not part of the site.
  A real unknown on the site reads "TBA".

## Pages

Every page keeps today's sections and features unless listed as dropped. Artboard names in
brackets are on the canvas. Since 2026-12-12 the canvas has one row per page in the order a visitor
clicks through (desktop, then phone, then other states, and a note with what was decided); a "Map"
board at the top links to every board. Boards that are no longer used (early tests, options not
chosen, replaced versions) sit in an Archive row at the bottom and are not part of this plan.

- **Header (all pages).** Logo, Events · Teams · Track record · Methodology, an event switcher
  (live, upcoming, finished; a red dot for live) and today's sun/moon theme button at the right
  end (user, 2026-12-11). Phone: logo, the theme button and a menu button; the switcher lives in
  the menu. The batch 1-3 artboards were drawn without the theme button; it is in the header all
  the same. The switcher opened (`NavSwitcher`): live first with a red dot and a tick on the open
  event, then upcoming by start date (colour line, place, dates, countdown), then finished, and
  "All events →" at the bottom; Esc or a click outside closes it. The phone menu opened (`PhMenu`):
  the four main pages as large rows, then the same event list and "All events →".
- **Footer (all pages)** (`NavFooter`). Today's line (data sources, logo trademarks, "Predictions
  are model output, not advice") plus a new column of links: All events, Teams, Track record,
  Methodology.
- **Not found** (`NotFound`). "Page not found" with links to Home, All events and Teams.
- **Home** (`ArenaImgOperator`, phone `PhHome`). Live event hero with the operator image: badge,
  name, dates, "Open playoffs" (or the live stage), Pick'Em and Market odds links, title odds.
  Next matches. Upcoming events as cards with a city banner, full event name, place, dates, team
  count and a countdown. Finished events with winner. "Our record". The hero image is the operator
  image with the dark layer and grain (user, 2026-12-11); that look belongs to the home hero and
  is not put on every banner.
- **All events** (`AllEvents`, new, `#/events`). Reached from "All events →" on the home page,
  in the switcher and in the footer. Filter buttons (All, Live, Upcoming, Finished, with counts);
  the live event as a wide card with its favourite to win; upcoming events as the home page's
  cards; finished events as rows (winner, favourite won N of M, "Open →"). Backtests not run show
  TBA.
- **Event banner and tabs (every event page).** Event image, status badge, name, organiser,
  place, dates, team count; tabs Overview, one per stage (from the config), Playoffs, Pick'Em,
  Market odds, Accuracy. Phone: tabs scroll sideways, the active one in view.
- **Event overview, live** (`EvOverview`). Stage boxes with the logos of the teams that advanced
  (live stage red, finished green); next matches with kickoff times in the visitor's time zone
  and one "(UTC+2)"-style label; "Who wins the Major?"; Model's predictions (favourite won N of
  M, one square per match). Dropped: title race chart, Brier numbers, map pool, the narrow title
  odds list. A next-match row opens that match on its Stage or Playoffs tab.
  "Who wins the Major?" (canvas `OvTitleC2`, now also in `EvOverview`): the three favourites as
  big cards (logo, seed, title chance in large type, a small path of semifinal, final and title
  chances, the next match with its chance), and a fourth box of the same height with the other
  teams as a 2x2 grid of small tiles (teams on the same chance share a tile, "2% each"). The
  section shrinks as teams drop out (at the semifinals the box holds one team; at the final, two
  cards). The Playoffs page keeps the full table.
- **Event overview, finished** (`EvOverviewDone`). Champion block with the title odds we gave
  them; podium (2nd, 1st, 3rd, 4th) and 5th-8th as tiles; stage boxes; model's predictions.
- **Backtest event** (`EvBacktest`, e.g. Cologne Major 2026). A finished event we only replay:
  "Finished" and "Backtest" badges; a plain banner in the event colour until it has art; tabs
  without data (Pick'Em, Market odds) are left out. Until the backtest runs, a "Backtest not run
  yet" box and TBA in the champion block, the predictions and the stage boxes.
- **Upcoming event** (`UpBannerB`, `PhUpcoming`). Banner with an "Upcoming" badge and a
  countdown in days; "Before it starts" timeline to scale (today, qualifiers, start, last day)
  with unannounced steps as TBA chips; team slots (known teams with our rank and latest event,
  unrated teams marked, dashed slots for qualifiers); the format drawn from the config (groups,
  where each place goes, the playoff bracket, map pool); an empty Predictions box until the field
  and draw are known. Tabs that cannot work yet are greyed. Also works with no teams known.
  Its banner does not reuse the home hero's dark layer and grain: the event's photo spans the
  whole banner in its own colours, with a short fade in the page colour only behind the text and
  the tabs on a plain strip below (`UpBannerB`, chosen over a plain colour block, `UpBannerA`).
- **Stage page** (`EvStage`, `PhStage`). Approved as is: Swiss bracket with win/loss arrows,
  the locked odds table with changes, the team panel. Phone: one round at a time (round buttons),
  "winners to / losers to" under each group, the table scrolls inside its box with the team
  column fixed, the team panel as a bottom sheet.
  While the stage is live (`EvStageLive`, Stage 3 before round 4): today's status line (Live,
  Waiting or Problem, with when results were last checked), the current round's matches with
  only the model's chance, the next round's groups as dashed boxes, "Odds now" with changes since
  round 1, and today's what-if: a click on a team in a match still to play. The team panel (stage
  page, desktop and phone) gets a "Full team page →" link to `#/teams/<team-id>` (new).
- **Playoffs** (`EvPlayoffs`, live `EvPlayoffsLive`). Dates under the title; a real bracket
  with connectors; probabilities table. Played matches show the score and the model's pick with a
  tick or a cross. A click on a team still to play sets a what-if win (W*, orange outline): an
  orange "What-if" bar names it and has "Reset", the bracket fills in, and the table shows the
  what-if odds with changes from the real ones. Nothing is saved (as today).
- **Pick'Em** (`EvPickem`). Only a "Work in progress" tag and "Pick'Em is being rebuilt" between
  warning-tape stripes until the Pick'Em rework.
- **Market odds** (`EvMarket`). Today's sections in the new look.
- **Accuracy** (`EvAccuracyB`, `PhAccuracy`). A remake of today's Track record page per event:
  big "favourite won N / M"; model vs bookmakers vs coin flip (Brier) on one scale; every match as
  a square in one row per stage (won, lost close, upset, to play), with gaps between rounds and
  empty boxes for playoff matches not played yet (bracket size from the config); "Were the
  percentages honest?" by the favourite's chance; biggest surprises. A stage row opens below
  itself (`AccStageOpen`): the stage's score with our error and the market's, every model version
  on the same matches, who we expected to reach the next stage (ticks and crosses, plus who made
  it from lower), then one column per round with each match as a small card (both teams, our
  chance, maps won, edge colour as on the squares, the older versions' chance).
- **Teams** (`Teams`, `PhTeams`). Not tied to one event: top 3 as large cards, then every team as
  a card (faint logo behind, rank and move since a date, last 5 as W/L squares, best map green,
  worst map red, latest event and how far it got, red dot when playing now). Search, "Top 10",
  "Playing now". Phone: two columns, the first 12 and "Show all".
- **One team** (`TeamFuria`, `PhTeamPanel`). A panel over the dimmed list ("All teams", "Team 1
  of 32", previous / next, close); full screen on a phone. Rating, form, title odds, one block per
  event (that event's road as match cards), map strength, rating over the event, lineup, form
  before the event.
- **Track record** (`TrackRecordB`). Headline numbers, one card per event (numbers left, one line
  of squares per stage right, one scale), model versions on the same matches, calibration.
  Backtests not run show TBA. An event row opens below itself (`TrackEventOpen`): one line per
  stage (matches, favourites won, our error, the market's, who-goes-through error, official
  version) and a link to that event's Accuracy tab. The two graphs as in `TrackRecordB`: one bar
  per version on a common scale with a coin-flip line, and per calibration bin a dot for what we
  said and a ring for what happened (chosen over tables, `TrackRecordA`). Accuracy's "Were the
  percentages honest?" uses the same dots.
- **Methodology** (`Methodology`). Today's content plus "In use now" (version, ratings updated,
  runs, map data window, versions scored alongside) and an "In use" tag on the versions timeline.

## Routes

Hash routes stay (any static host, no rewrites).

- `#/` home · `#/events` all events.
- `#/e/<event-id>/` overview · `…/stage/<stage-id>` · `…/playoffs` · `…/pickem[/<stage-id>]` ·
  `…/market[/<stage-id>]` · `…/accuracy`.
- `#/teams` · `#/teams/<team-id>` (the panel open over the list) · `#/track-record` ·
  `#/methodology`.
- Today's event routes (`#/stage/:id`, `#/playoffs`, `#/pickem`, `#/market`) redirect to the
  matching page of the current event, and `#/team/:id` to `#/teams/<team-id>`, so old links keep
  working. `#/track-record` and `#/methodology` keep their URLs.
- Today's placeholder routes `#/match/:a/:b` (matchup) and `#/odds` (odds over time) are dropped
  (user, 2026-12-12); they show Not found. A later version may bring them back (roadmap).
- **Built in phase 3 (2026-12-13):** `site/src/lib/router.ts` (`parseHash`, `eventHref`, redirects;
  tests in `router.test.ts`); each event loads when its page opens (`WithEvent` in `App.tsx`),
  so the top-level await is gone. Until their phases: home and All events showed a plain event
  list (replaced in phase 5), Teams a placeholder, Accuracy and `#/track-record` today's track record page,
  and the nav keeps the open event's tabs (phase 4 replaces it with the header and banner tabs;
  `scripts/ui-audit.ts` finds pages through the nav, so it needs a look then).
- **Built in phase 4 (2026-12-13):** `SiteHeader` (switcher and phone menu, from 1024 px down),
  `EventRows`, `EventBanner` (tabs; `data-scrolls` on a phone), `SiteFooter`, `NotFoundPage`,
  banner colours in `theme.css` (`banner-*`, the same in both themes). The UI audit and the README
  screenshots find pages through `scripts/lib/site-routes.ts` (home links, then each event's tabs,
  plus a Not found address).
- **Built in phase 5 (2026-12-13):** `HomeHero` (the live event, else the next to start, else the
  latest finished with its champion), `HomePage`, `AllEventsPage` (`?show=` filter), shared
  `EventCards`. Their numbers come from `virtual:event-highlights` (`vite.config.ts` runs
  `site/src/lib/event-highlights.ts` on each event's snapshots at build time: favourites won per
  stage, and the latest snapshot's title odds and matches still to play), so neither page loads
  snapshots.
- **Built in phase 6 (2026-12-13):** `OverviewPage` in three states from `site/src/lib/overview.ts`
  (stage boxes, next matches, "Who wins", final standings, the model's squares; tests in
  `overview.test.ts`): live or about to start (`StageBoxes`, `NextMatchList`, `TitleRace`,
  `ModelRecord`), finished (`ChampionBlock`, `FinalStandings`) and a backtest not run yet. "Who
  wins" and the next matches read the latest snapshot (dated on the page, teams knocked out since
  left out), like the home page; the Stage and Playoffs pages keep the live simulation. Title odds
  show only when the snapshot covers the whole field (at PGL Singapore from Stage 3), on the home
  hero too. Kickoffs come from `bookmaker-odds.json` (`startsAt`, Liquipedia), else "Time TBA".
  Squares use the Accuracy colours (won, lost a close one, upset, to play) rather than the
  mockup's orange, as `docs/core/design.md` keeps the accent for predictions; the champion's
  podium step is the win colour for the same reason. `config.backtest` marks a backtest (a
  "Backtest" badge; no Pick'Em or Market odds tab). `UpcomingPage` for announced events
  (`site/src/lib/upcoming.ts`, `team-history.ts`) with the `UpBannerB` banner in `EventBanner`
  (any upcoming event) and greyed tabs; `AnnouncedStage` gained `groups`, `format` and
  `placements` for the format drawing. States today's data cannot show are checked with
  `site/src/lib/preview.ts`: `vite --mode states` (`site/.env.states`, launch config
  `site-states`, port 5175) shows PGL Singapore as it stood before the quarterfinals and the
  fictional events in `site/fixtures/events/`; a normal build never includes them.
- **Built in phase 7 (2026-12-13):** the Stage and Playoffs pages. Shared: `PageHeader` with the
  status at the right end (`FreshnessBar`: red "Live" with the round, outlined "Final" badge),
  `BracketHeading`, `WhatIfBar` (both pages), `ScrollTable` (wide tables scroll with the team
  column fixed), `RoundButtons` and `useMediaQuery` (below 768 px both brackets show one round at
  a time). Stage: groups not drawn yet are dashed boxes, the odds table shows every column on a
  phone, the team panel has "Full team page →" and is a bottom sheet on a phone (`TeamSheet`).
  Playoffs: match cards with kickoff times (logged kickoffs, else the result's time, else "Time
  TBA"), a team still to play is one button, the title column has bars, and with a what-if on the
  table compares against a second run without it. A live Swiss stage is checked by pointing
  `site/.env.states` at a Swiss round (e.g. `…/stage-3-r4`) for that run.
- **Built in phase 8 (2026-12-13):** Market odds as `EvMarket`: the stage sub-tabs beside the
  title, a three-cell scoreboard, the rounds with their match rows, reasons and slips, and a "What
  a pick is" box from the shown stage's own `marketRule` (beside the rounds when there is room,
  else under them). `PageHeader` gained `size` (`section` for this page's smaller title). Pick'Em
  is the `EvPickem` banner only, over the event's art (tape stripes are an SVG pattern, so no new
  gradient). Today's picks board and its browser store are removed (last in commit 5630c8d; picks
  already saved stay in the browser); `engine/pickem.ts` and the simulation's outcome collection
  stay for the rework.
- **Built in phase 9 (2026-12-13):** the Accuracy tab (`AccuracyPage`, `AccuracyStage`,
  `CalibrationDots`; numbers from `site/src/lib/accuracy.ts`, tests beside it), with the same
  scoring as the Track record page. Head: favourites won and model vs market vs coin flip. One row
  per stage with a square per match; a click opens it below (`?stage=<id>`): score, every version
  on the same matches, who we expected to advance (finished Swiss stages), a column per round of
  match cards and the stage's own honesty dots. Then honesty by the favourite's chance
  (`favouriteCalibration` in `engine/scoring.ts`; `CalibrationDots` is for Track record too) and
  the five biggest surprises. `#/track-record` keeps today's page until phase 11.
- **Built in phase 10 (2026-12-13):** the Teams page (`TeamsPage`, `TeamsBanner`) and one team
  (`TeamProfile`, a modal dialog over the list; 920 px wide, full screen below that). Ranks and
  ratings are the latest model version's rating set; moves and the rating graph come from that set's
  saved history (`virtual:team-data` in `vite.config.ts`, with the coach and HLTV player ratings
  read from each team note by `site/src/lib/team-notes.ts`). Moves count from the last ratings saved
  before the latest event started, else the first saved ones (at PGL Singapore 29 Nov). Numbers:
  `site/src/lib/teams.ts` (pure, tested) and `team-list.ts`. An event block shows each match with
  the official chance before it; a live event adds today's title odds and the next match, a finished
  one the title odds before its last stage. A team the model does not rate is Not found. Closing a panel opened from the list steps back in history. Backtest
  events get no block in the panel. Filter and
  search are in the address (`?show=`, `?q=`). The UI audit opens one team's panel, and measures
  only the dialog while a modal one is open.
- **Built in phase 11 (2026-12-14):** the site-wide Track record (`TrackRecordPage`,
  `TrackEvent`, `VersionBars`; totals in `site/src/lib/track.ts`, tested) and Methodology. Track
  record loads every started or backtest event when opened and scores each with `eventAccuracy`
  (the Accuracy tab's numbers), so the page adds no scoring of its own; backtests keep a row but
  are left out of the headline numbers and the calibration dots. An event row opens with
  `?event=<id>` (`site/src/lib/use-open-row.ts`, shared with Accuracy) and the UI audit opens each one.
  Methodology reads only bundled data: "In use now" is the live stage's model version, else the
  latest one, with its rating set's last update, run count, map data window and alongside
  versions. `TeamsBanner` became `PageBanner`, the banner of Teams, Track record and Methodology.
- **Built in phase 12 (2026-12-14):** the phone pass, every page in the iOS Simulator (iPhone 17e)
  beside its phone board. Header and footer links, the small text links, filter buttons, stage tabs
  on Market odds and the phone bracket's team rows are at least 44 px high (Swiss bracket rows stay,
  see the open questions). Track record's three headline cards are compact (two across), so the
  first event row is on the first phone screen; the what-if bar is half as tall; the playoff
  probabilities keep the title column and its change on screen; Upcoming shows the team slots two
  across, as `PhUpcoming` draws them. The team panel and team sheet take the focus themselves when
  they open, so no button starts with a ring.

## Data and config

- **Event config** (`data/schemas/event-config.ts`) gains: `location` (city, country, venue),
  `tier`, `prizePool` (USD), and `look` (colour, short mark such as "BLAST Malta", banner file,
  image position). Each sourced like the rest of the config.
- **Announced events.** A light config for an event whose teams or stages are not all known:
  name (the organiser's own, e.g. "BLAST Premier Bounty S1 2027"; Liquipedia's page title only as
  the source to read), organiser, dates, location, tier, prize pool, team count, format summary (groups and
  playoff shape), map pool, known teams with how they qualified, qualifier slots with dates or
  TBA, and its sources. The `new-event` skill writes it first and grows it into a full config.
  A team that is not in `data/teams/registry.json` shows as "not rated yet".
- **Status** (upcoming, live, finished) comes from dates and results, never typed by hand.
- **Loading.** `site/src/lib/data.ts` already reads every event's config; load each event's
  snapshots only when that event is opened, so the home page stays light.
- **Site-wide team data.** Rank and move since a date, last 5 matches, best and worst map, latest
  event and how far it got: from every event we follow, plus the team histories in `data/teams/`.
- **Art in the repo.** Finished banners go to `site/public/art/<event-id>.webp` (about 1920x640,
  compressed), with the prompt, seed and model kept in `docs/art.md`. The generator itself stays
  on the Mac.
- **Built in phase 2 (2026-12-13).** `data/schemas/event-details.ts` (details, look,
  `AnnouncedEvent`), `engine/event-status.ts`, `site/src/lib/event-summary.ts` (`eventSummaries`),
  `loadEvent` in `site/src/lib/data.ts`, `scripts/art-webp.ts`. A config written on main before
  the switch (the `new-event` skill) needs the new fields when main is merged into
  `feat/a2-site`; `npm run validate` says which.

## Build phases

A2 is built on one long-running branch, so the user can click through the real new site before it
goes live (user, 2026-12-13):

- **The branch.** `feat/a2-site`, cut from `origin/main` after the Major final.
- **One PR per phase, into `feat/a2-site`,** never into main, in the order below. Each starts from
  `feat/a2-site`, keeps every page working, and is shown to the user on the branch preview before
  it merges there.
- **Main flows in.** Merge `origin/main` into `feat/a2-site` regularly (at least before each phase
  starts), so the poller's data commits and other fixes keep reaching the branch.
- **Branch preview.** The worktree `../cs2-preview` stays checked out on `feat/a2-site`; the
  `branch-preview` launch config serves it on port 5174 (CLAUDE.md, "Commands"). Pull it after
  each phase merges.
- **The switch.** Main gets one merge of `feat/a2-site`, when the user decides; until then the
  live site keeps today's look.

0. **Design rules** (`core/*` branch): rewrite `docs/core/design.md` for A2 (the look above,
   status colours, event colours, images, phone rules), dark and light tokens as confirmed on the
   canvas.
1. **Tokens and fonts:** new colours for both themes in `site/src/theme.css`, self-hosted fonts,
   the grain texture; the theme switch stays. Pages look darker but keep their layout.
2. **Data:** config fields, the announced-event config and its schema, status from dates, lazy
   snapshot loading, art files; `npm run validate` covers the new files.
3. **Routes:** event URLs, site-wide pages, redirects from today's routes, the placeholder
   routes dropped; router tests.
4. **Shell:** header, event switcher, phone menu, footer, Not found, event banner with tabs.
5. **Home page and All events.**
6. **Event overview** (live, finished and backtest) **and the upcoming-event page.**
7. **Stage and Playoffs pages,** live states and what-ifs, phone bracket included.
8. **Market odds and the Pick'Em banner.**
9. **Accuracy tab,** including the stage-row detail view (`AccStageOpen`).
10. **Teams and the team panel.**
11. **Track record and Methodology.**
12. **Phone pass:** every page in the iOS Simulator at phone size, beside the desktop page (the
    user's wish: the canvas cannot give the feel of a phone); fix what it shows.
13. **Wrap-up:** `CLAUDE.md`, docs, skills, agents and routine prompts that name pages or routes,
    the "Switch checklist" below, roadmap to the archive. README text and screenshots moved to after
    the user's UI changes (user, 2026-12-14).

## Done, per phase

- `npm run check` and `npm run ui-audit` pass (1440, 1024 and 375 px; no page scroll sideways,
  nothing cut off, contrast).
- Layout phases (4-11) also get the `ui-reviewer` agent once, scoped to the changed pages.
- Every number on screen comes from data with a source; nothing invented, unknowns read TBA.
- Docs that describe the changed behaviour are updated in the same PR (golden rule 12).
- The user has seen the branch preview and said yes.

## Switch checklist

For the day the user says to switch. Until then main keeps the old look.

**Before**

1. The user's UI changes from the preview are merged into `feat/a2-site`; the open questions below
   are answered, or left as built on purpose.
2. README, in a PR into `feat/a2-site`, after the UI changes. Left undone in phase 13 on purpose:
   - screenshots in `docs/images/` (stage, market odds, track record) still show the old look:
     `node scripts/readme-screenshots.ts`, and decide whether to add the home page;
   - text: nothing is wrong today, but "What it does", the captions and the alt texts say nothing
     about the home page, several events, upcoming events, Teams or the Accuracy tab.
3. Also left for after the UI changes: any description of the look in this plan or elsewhere that
   the changes rewrite (`docs/core/design.md` only on a `core/*` branch).
4. Merge `origin/main` into `feat/a2-site` once more. An event set up on main since the branch was
   cut needs the new config fields (`npm run validate` says which). `npm run check`,
   `npm run validate` and `npm run ui-audit` pass.

**The switch**

5. In the PR into main (or its last commit): take `feat/a2-site` out of the `branches` lists and
   comments in `.github/workflows/check.yml` and `guard.yml`, and out of `docs/automation.md`,
   section 3.
6. Tag main first (`pre-a2`), so the old site is one checkout away.
7. Open the PR `feat/a2-site` → main. It changes `engine/` and `scripts/lib/`, so merge in a safe
   window (`scripts/merge-window.ts <event>`) if an event is running. The repository only squash
   merges: the branch lands as one commit, and GitHub deletes `feat/a2-site`.

**After**

8. On the Mac: pull main, `npm ci` (the fonts are new dependencies), remove the `../cs2-preview`
   worktree. The `branch-preview` launch config stays for later branches.
9. Docs: `CLAUDE.md`'s line for this file ("built on `feat/a2-site`"), this plan's header and
   "Build phases", and the roadmap ("Next up" to the archive).
10. Cloud routines (read 2026-12-14): no prompt names a page or route, so none has to change. The
    weekly cleanup prompt names a README section "Current limitations" that does not exist (true
    before A2 too); fix it with the user's yes.
11. Test events: `site/fixtures/events/` and `site/.env.states` ship in the repository but never in
    a normal build (`VITE_PREVIEW_FIXTURES` is unset there). Keep them: between events they are the
    only way to see the live, upcoming and backtest states.

## Open questions for the user

Chosen while the phases were built unattended; change any of them on request.

- Phase 7, Playoffs (phone): there is no phone board for the bracket. Chosen: one round at a time
  with "Quarters / Semis / Final" buttons, like the phone Stage page. Decide: keep it, or one long
  list of all rounds.
- Phase 7, Playoffs: `EvPlayoffsLive` tints the final's card red. Left out, because live red means
  "on now" (design.md). Decide: should the final card stand out, and in what colour?
- Phase 7, Stage and Playoffs: the What-if bar sits above the bracket as drawn, so the first
  what-if click at the top of the page moves the bracket down by the bar's height. Decide: keep it
  there, or put it under the bracket.
- Phase 7, Stage: the boards show the model's pick in orange with a coloured ✓ ✗; kept the muted
  green / red marks from design.md. Decide: keep, or follow the board.
- Phase 7, Playoffs (phone): the probabilities table uses short names and drops the Seed column,
  so the title chance is on screen. Decide: keep, or full names with a sideways swipe.
- Phase 7, Stage and Playoffs: the What-if bar now sticks to the top of the screen while you
  scroll, so "Reset" stays in reach. Decide: keep, or a fixed bar at the bottom on a phone.
- Phase 7, all kickoffs (also the overview): they read "Dec 11 14:00" while dates elsewhere read
  "11 Dec". Decide: one day-month order everywhere?
- Phase 7, Stage (live): the status line keeps today's wording ("Checked 3 min ago, next in about
  12 min") after "Round 4 next", and "Odds now" says which ratings date it uses rather than the
  board's "updated" time. Decide: shorten either line?
- Phase 8, Pick'Em: the tab now shows only the banner, as decided on 2026-12-11, so the picks board
  (and picks saved in this browser) cannot be opened until the rework. Decide: keep it so, or bring
  the old board back under the banner.
- Phase 8, Pick'Em: the board's banner uses a second generated image that is not in the repo.
  Used the event's banner art, cropped lower. Decide: keep, or make a second image (`docs/art.md`).
- Phase 8, Pick'Em: the tape stripes and "Work in progress" tag are accent orange as drawn, though
  orange otherwise means the model. Decide: keep, or a neutral or other colour.
- Phase 8, Market odds: the box reads "the market's chance, margin removed" where the board says
  "the bookmaker's", because closing lines average several bookmakers. Decide: keep the wording?
- Phase 9, Accuracy: the boards `EvAccuracyB` / `PhAccuracy` draw "Were the percentages honest?"
  as blue bars with an orange tick; built as the dots this plan names (said dot, won ring), with a
  plain grey line between them where `TrackRecordB` turns it red for a wide gap. Decide: keep?
- Phase 9, Accuracy: the model / market / coin flip scale is a plain line, not the board's
  green-to-red gradient (design.md allows gradients in two places only). Decide: keep?
- Phase 9, Accuracy (stage open): kept from today's page although not on the board: every team's
  chance to advance ("Also out"), the advance error, each stage's own honesty dots, "Bo1 map
  guessed" per version, when each round was saved, and each match's format and error. Decide: trim
  any of them?
- Phase 9, Accuracy (stage open, phone): the model's reason for a match shows on hover only, as
  today, so a phone cannot read it. Decide: add a tap to show it?
- Phase 9, Accuracy (stage open): added beyond the board a "Close <stage>" button under an open
  stage (a phone stage is several screens long), "Final" / "3rd place" on the two last playoff
  cards, and the key above the round columns. Decide: keep, or fold rounds on a phone too?
- Phase 10, Teams: the top three cards show the big "#1" in grey, not the board's faded orange,
  which is under the contrast rule. Decide: keep, or full orange.
- Phase 10, Teams: the rating graph's bars are solid orange (design.md allows gradients in two
  places only), and each bar is scaled between the team's lowest and highest rating, so small
  changes look large. Decide: keep, or bars from a fixed floor.
- Phase 10, Team panel: player bars are grey, not orange as drawn, because HLTV's rating is not our
  model. Decide: keep?
- Phase 10, Teams: "moves since 29 Nov" counts from the first ratings saved for the official model
  version (in the middle of Stage 2), so teams out before then show their move from others' results
  only. Decide: keep, or count from before the event (needs a replay of the early results).
- Phase 10, Team panel: a finished event shows "Title odds before the playoffs" (the last stage we
  have them for). Decide: keep, or the odds before the team's first stage.
- Phase 10, Teams: on a phone the panel's previous and next buttons are arrows only, and the best
  and worst map chips on the cards drop the words "Best" and "Worst" (colour and a footnote say
  which), as drawn. Decide: keep?
- Phase 10, Teams: the saved ratings of the official model version start on 29 Nov, after Stage 1
  and most of Stage 2, so the rating graph and the moves start there and the page says so (teams out
  by then read "no match since 29 Nov").
- Phase 10, Team panel: under the name it prints Liquipedia's full team name, as drawn ("FURIA
  Esports"), though design.md says never a longer variant. Decide: keep or drop it.
- Phase 10, Team panel: on played matches the % follows the bracket's pick marks (✓ ✗, muted) as
  design.md says, not the board's orange; a caption says what the % is. Decide: keep?
- Phase 11, Track record: the version bars start at zero, so gaps of a few thousandths look small;
  each bar prints its number and the best is named. The board's bars start higher. Decide: keep,
  or zoom the scale.
- Phase 11, Track record (event open): "Our error" is coloured by the matches that have bookmaker
  odds, and a second line "ours on these" shows when that is not every match. "Who goes through"
  reads "–" for the playoffs, where the board says "after the final" (we score no such number).
  Decide: keep?
- Phase 11, Track record: backtests (none run yet) are kept out of the headline numbers and the
  calibration dots, as they are replays rather than predictions saved beforehand. Decide: keep?
- Phase 11, Methodology: "In use" is accent orange, not the board's green (green means finished or
  a win in design.md), and between events "In use now" reads "Made the odds at …". Decide: keep?
- Phase 12, Stage (phone): the Swiss bracket's team rows and % buttons are about 25 px high, over
  the 24 px in design.md but under 44; taller rows would make every round much longer. Decide:
  keep, or taller.
- Phase 12, Stage and Playoffs (phone): the hints now say "tap" where the desktop says "click"
  (Methodology still says "Click a prediction"). Decide: keep.
- Phase 12, what-if bar (phone): it drops "The bracket and the odds below include it; nothing is
  saved." to stay short while it sticks to the top. Decide: keep, or the full sentence.
- Phase 12, Track record (phone): the three headline cards are smaller than on desktop (two of
  them side by side). Decide: keep.
- Phase 13: the large team logos (champion, Teams cards, team panel) are drawn from 120x80 files, so
  they may look soft on a phone screen. Decide: fetch larger copies (`research/team-logos.ts`), or
  leave them.
