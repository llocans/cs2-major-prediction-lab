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

Measured from the confirmed artboards. Phase 0 writes it into `docs/core/design.md`, which holds
today's values: the panel, raised, line and muted shades below changed on 2026-12-22 ("Background
levels", at the end).

- **Ground and ink.** Page `#0e0f12`; panels `#16171b` (raised `#1a1b20`); lines `#22252a` /
  `#2b2e34`; ink `#ecebe6`, secondary `#c9cbd0` / `#9a9da4`, muted `#80848c`. Text keeps 4.5:1.
- **Colours with one meaning each** ("Signal", user 2026-12-14; the table is in
  `docs/core/design.md`). Orange `#ff7a3d`: the model only. Red `#e5484d`: live only. Green
  `#5fbf8a`: wins and finished. Loss `#e87a6a`, with a soft strength `#8a4a44` for close losses.
  Ink: selected, active, focus. Everything else greyscale; calibration has no colour of its own.
- **Light theme ("soft", chosen 2026-12-11).** Ground `#e7e4dc`; cards `#f0eee8` (a touch lighter
  than the ground); raised `#dcd8ce`; lines `#cdc9be` / `#c3bfb3`; ink `#15171b`, secondary
  `#2c3036` / `#3f434b` / `#4b4f56`, muted `#53575e`. Darker status colours: orange `#a63808`, live
  `#b3262b`, finished / win `#2a6248`, loss `#8f3328`. Every text colour keeps 4.5:1 on the ground,
  the cards and the raised boxes (measured). Banners and card image bands keep the dark look.
- **Event colour.** Each event has one colour (e.g. BLAST Malta `#9b7bff`) for its card's top
  line and mark; on the event's own pages it leads (name's edition line, banner wash, heading
  strips). Never for data.
- **Type.** Headings and big numbers: Barlow Condensed 600-800, upper case for headings. Text:
  IBM Plex Sans 400-600. Both SIL OFL, self-hosted (no Google Fonts call from the site). Numbers
  tabular.
- **Images and brand.** Untouched generated images under a dark gradient layer: event art with a
  grain texture, the site's own photos with scan lines. No other filters. No logos, text, Valve
  agents or maps in the art (`docs/art.md`). The brand (the % sight mark, the header on the page's
  top image) is in `docs/core/design.md`, "Brand".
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
- **Home** (`ArenaImgOperator`, phone `PhHome`; redrawn in review rounds 2 to 4). The operator
  image hero with "AI vs MARKET" over two lines, a button to what is live or how the AI did at
  the last event (the next event is a link beside it) and two site numbers (the share of all matches
  called right, how often the AI's 70%+ favourites won); the season's events as a
  draggable row with "today" marked; three columns, Live (the title favourite, or the next event's
  art with "Nothing live until 14 Jan"), Upcoming (the next three) and Finished (art, name, dates,
  place; the winner's logo), from 768 to 1279 px Live and Finished stacked beside a longer Upcoming
  (user's pick, 2026-12-22; with two events live, Live beside Upcoming and Finished); the value picks to close.
- **All events** (`AllEvents`, new, `#/events`). Reached from "All events →" on the home page,
  in the switcher and in the footer. Filter buttons (All, Live, Upcoming, Finished, with counts);
  the live event as a wide card with its favourite to win; upcoming events as the home page's
  cards; finished events as rows (winner, favourite won N of M, "Open →"). Backtests not run show
  TBA.
- **Event banner and tabs (every event page).** Event image, status badge, name, place and dates
  (an upcoming event also organiser, team count and prize pool); tabs Overview, one per stage (from the config), Playoffs, Pick'Em,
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
  where each place goes, the playoff bracket, map pool); beside it, as high as it, an empty
  Predictions box until the field and draw are known. Tabs that cannot work yet are greyed. Also works with no teams known.
  Its banner does not reuse the home hero's dark layer and grain: the event's photo spans the
  whole banner in its own colours, with a short fade in the page colour only behind the text and
  the tabs on a plain strip below (`UpBannerB`, chosen over a plain colour block, `UpBannerA`).
- **Stage page** (`EvStage`, `PhStage`). Approved as is: Swiss bracket with win/loss arrows,
  the odds table with changes (once the stage is
  over: the chances saved before it and how each team finished), the team panel. Phone: one round at a time (round buttons),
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
  One of them, `fixture-forfeits-2026`, is finished with a forfeited Swiss match and final.
  The same build has the variants page, `#/lab` (`site/src/lab/`): versions of one section side by
  side, to pick from (the `ui-review` skill, "Variants").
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
  see "Decided" at the end). Track record's three headline cards are compact (two across), so the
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

**Left for the switch:** the user's go (step 1), then steps 4 to 7, then 8 to 11.

**Before**

1. The user's UI changes from the preview are merged into `feat/a2-site`. Review rounds 1-6 are
   in (to PR 210); open until the user has clicked through the result and says to switch.
2. **Done 2026-12-14.** README text and screenshots for the A2 site, the home page included.
3. **Done 2026-12-14.** Descriptions of the look that the review rounds changed: this plan's "The
   look" and "Home" now follow `docs/core/design.md`.
4. Merge `origin/main` into `feat/a2-site` once more. An event set up on main since the branch was
   cut needs the new config fields (`npm run validate` says which). `npm run check`,
   `npm run validate` and `npm run ui-audit` pass. (Last done 2026-12-14; again on the day.)

Also done 2026-12-14: the live stage box's "Live" and "Next" labels keep 4.5:1, and the audit
now measures the preview states too.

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
   "Build phases", and the roadmap ("Order of work", step 1, to the archive).
10. Cloud routines (read 2026-12-14): no prompt names a page or route, so none has to change. The
    weekly cleanup prompt names a README section "Current limitations" that does not exist (true
    before A2 too); fix it with the user's yes.
11. Test events: `site/fixtures/events/` and `site/.env.states` ship in the repository but never in
    a normal build (`VITE_PREVIEW_FIXTURES` is unset there). Keep them: between events they are the
    only way to see the live, upcoming and backtest states.

## Decided (2026-12-14)

The user's first review round on the branch preview, built the same day. Colour scheme "A · Signal"
over a blue "said vs happened" one and a greyscale one (`docs/core/design.md`, "Colours").

Answered by the user:

- Playoffs final: stands out without red: a larger card, a neutral edge, a "Final" tag.
- Dates: day first everywhere, "11 Dec", kickoffs included.
- Pick'Em: the banner only, over its own "work in progress" image (`docs/art.md`).
- What-if bar: stays at the top, and its slot is always there while a match is still to play.
- Live status line: short, "Live · Round 4 next · updated 14:02"; the rest on hover or tap.
- Market odds: keeps "market".
- Accuracy charts: the dots and the plain line stay.
- Accuracy extras: kept, folded behind "More detail" in each opened stage (advance error, "Also
  out", the stage's honesty dots, Bo1 map guessed, when each round was saved, each match's format
  and error).
- Rating graph: one scale for every team.
- Team panel: no full-name line, for any team.
- Team panel, finished event: title odds before the team's first stage that has them (at PGL
  Singapore from Stage 3; title odds need a simulation of the whole event).
- Version bars: zoomed, with the axis start written and marked on the bars.
- Playoffs "Who goes through": "n/a · knockout".
- Backtests: stay out of the headline numbers.
- Accuracy additions ("Close stage", "Final" and "3rd place" labels, key above the rounds): kept.
- Rating moves before 29 Nov: the ratings were replayed from before the event (PR 195), so moves and
  graphs start on 21 Nov.

Kept as built (no change asked): muted green and red pick marks on played matches, grey "#1" and
grey player bars, the pick marks' % in the team panel, "Made the odds at" between events. "In use"
is now neutral, and the Pick'Em tape too.

Phone questions, decided on the iPhone simulator (the user left them to the build):

- Playoffs rounds: one at a time. Four cards fill about one screen; one long list would push the
  odds table three screens down.
- Table names: short names, no Seed column: Semis, Final and Title are then on screen.
- What-if bar: sticks to the top, in the slot it already has; a bottom bar would fight the
  browser's toolbar.
- Match reason (Accuracy): a "Why?" button, since a phone has no hover.
- Team panel arrows: arrows only; "3 of 32" between them says what they step through.
- Map chips: "Best" and "Worst" written out, since colour no longer tells them apart.
- Swiss rows: taller (40 px) only for matches still to play, where the % is a button; played rounds
  stay short.
- "Tap" on phones, "click" elsewhere, Methodology too.
- What-if sentence: "THE ONE over Vitality" and "Reset", one line.
- Headline cards (Track record): stay small, two across, so the first event is on the first screen.
- Team logos: fetched again at 240x160, so they are sharp on a phone.
- Rating graph: only the first and last values are printed, with one axis label per stage; 19 bars
  cannot each carry a number.

## Review round 2 (2026-12-14): options (picked in round 3: header B, event name B, home a mix of B and C)

The user's second round on the branch preview. Built straight away (no options asked for):

- One banner height (200 px, 184 px on a phone) on All events, Teams, Track record and
  Methodology (`PageBanner`); All events got one. They show the operator image (`operator.webp`),
  which also stays the home hero's; each event has its own art (`docs/art.md`).
- Event art: Singapore's banner is now a Singapore scene, and the four announced events have art.
- Real announced events from Liquipedia (`data/events/<id>/announced.json`): BLAST Bounty Winter
  2027, PGL Bucharest 2027, IEM Kraków 2027, PGL Cluj-Napoca 2027.
- The underdog's % is orange (a model number) in the playoff bracket, the overview and home; the
  team panel says "Current rating" on a finished stage; the playoff bracket uses the event's team
  names, as its table does; home's next matches are in kickoff order with times.

Options, switched in the dev server (`variants.ts`; `?home=`, `?header=`, `?name=`
before the `#`, or the switcher in the corner; a normal build shows the defaults and has no
switcher). After the pick the losing options and the switcher are removed:

- Home: A front page (the site in the hero, then Live, Upcoming, Finished stacked), B live desk
  (the hero is what is on now or next, then the season in date order), C board (a short hero,
  then three columns).
- Header: A lockup with a thin live/next strip above, B the name in an ink block with tabs on the
  bar, C masthead (a name row and a navigation row with the live/next line).
- Event name: A the place big under a small series line, B the series over the place in grey,
  C one line.
- Still open for `docs/core/design.md` (`core/*` branch, with the pick): Market odds keeps win and
  loss colours for money won or lost (not written there yet); the two-line event name if chosen.

## Review round 3 (2026-12-14): colour, options waiting for the user's pick

The user's notes on round 2: the site is bland ("black, a soldier and white text"); colour shows only
in the brackets. Picked in round 2 and built in: header B (the name at the left, the pages as tabs on
the bar), event name B (two lines). Home A, header A and C, name A and C and the home lead "live
desk" hero are removed.

Built straight away (no options asked for):

- Event name: the series line big and white ("PGL MAJOR"), the edition under it smaller and in the
  palette's colour ("SINGAPORE 2026"). Shown on event banners, the season tiles and the live card.
- Teams: the top three's rank number and top edge in gold, silver and bronze.
- Home: no title-odds bars; the live card shows only the title favourite in one line.

Options, switched in the dev server (`variants.ts`; `?palette=`, `?logo=`, `?home=`,
`?copy=` before the `#`, or the switcher in the corner):

- Palette: A Cobalt, B Ultraviolet, C Event-led, x off (greyscale, to compare).
- Logo: A one brand-coloured block (mark, "CS2" over "PREDICTION LAB"), B the same lockup with only
  the mark and "CS2" in the brand colour.
- Home: A the season row, then Live, Upcoming and Finished as three columns, then our record;
  B the season row, then Live (with its next matches), Upcoming and our record.
- Hero line: A "Called before the round.", B "No hindsight.", C "Every call on the record.", each
  with one short line under it.

### Palette rules (draft; into `docs/core/design.md` after the pick, on a `core/*` branch)

Signal stays as it is: orange = the model, red = live, green = win and finished, the loss colours,
ink = selected. The palette adds a brand layer for the site's own frame. It never colours data, a
number, a team, a result or a selected thing.

The brand colour goes in exactly these places, and nowhere else:

1. The logo (the mark and "CS2"; in logo A the whole block).
2. A 3 px line along the top of the header; the header ground is the page ground with 4% brand.
3. A 4 px tick before every section heading and page title (home sections, board columns, Data,
   Bracket, Final standings, …).
4. Panel header strips: the board's column heads and the Swiss record groups' head strips, filled
   with 9% brand on the panel (`--strip`). Text on a strip is ink, ink-2 or ink-3 only.
5. Banners (home hero, Teams, Track record, Methodology, All events): a brand wash over the right
   side of the dark layer (26%, away from the text) and a 2 px brand bottom line. Event banners
   keep Signal's live red or finished green line.
6. The edition line of an event's name, in the brand's light tint.
7. Methodology's frame: the "In use now" edge and dot, the four steps' top edge, icons and numbers,
   the Data tags, the current version's top line and "In use" chip.

Metal colours (gold `#e3bb4f`, silver `#b9c2cc`, bronze `#c88d60`; light `#7a5d0c`, `#59626d`,
`#8b5430`) mean a top-three place and appear only on the Teams page's top three (rank number and top
edge). Later, if wanted: an event's final placements.

Event colours (config `look.colour`) stay on the event's own cards, tiles, plain banners and the
switcher line, as today.

| | A Cobalt | B Ultraviolet | C Event-led |
| --- | --- | --- | --- |
| Brand, dark / light | `#4d8dff` / `#2453c7` | `#a08cff` / `#5b3fd1` | `#4d8dff` / `#2453c7` |
| Grounds | blue-black (`#0b0e15`, panels `#121722`); light `#e3e6ec` | plum-black (`#0e0c13`, panels `#16131e`); light `#e6e2ea` | grey as today |
| On an event's pages | the brand | the brand | the event's colour takes slots 3-6 (ticks, strips, wash, banner line, edition) |
| Clash to fix if picked | IEM Kraków's event blue `#5fa8e8` sits close to the brand | BLAST Bounty's violet `#9b7bff` is nearly the brand: give BLAST another event colour | none: the brand is only on site pages, the logo and the header |

Text contrast stays 4.5:1 on every ground, panel and strip in both themes (`npm run ui-audit`).

Still for `docs/core/design.md` with the pick: Market odds keeps the win and loss colours for money
won or lost.

## Review round 3, step 1b (2026-12-14): the brand and the hero line

Picked by the user from round 3 and built in: home A (the season row, then Live, Upcoming and
Finished as three columns, then our record), palette C (grey grounds; on an event's pages the
event's own colour leads: its banner line and wash, its heading strips and the edition line of its
name), header B with the one-unit wordmark, event name B, the Teams top-three metals, and the
tinted heading strips (a heading on its own shade, the content below on another). Palettes A, B
and x, home B and the logo options are removed. The user called the blue logo fill and the blue
lines on banners and section headings generic, so the site has no brand colour any more: no heading
ticks, no blue header line, no brand wash or line on site banners; Methodology is back in ink.

Options, switched in the dev server (`variants.ts`; `?brand=` and `?copy=` before the
`#`, or the switcher in the corner). The brand shows in the header, the footer, the home hero and
the site-wide banners (All events, Teams, Track record, Methodology); event pages keep their art.

- Brand A, Arena: an empty arena under its lighting truss (`brand-arena.webp`) behind the header,
  the footer and the site-wide banners, with broadcast scan lines over it (the texture of PGL's
  hero). The header and the footer are dark in both themes, like a broadcast's bar. The mark: a %
  whose upper ring is a sight (a ring with a crosshair gap) and whose lower dot is the hit: the odds,
  aimed (`components/Brand.tsx`, `SightMark`).
- Brand B, Sight: the same frame on an LED video wall's glow (`brand-led.webp`, mirrored so the
  glow sits away from the text), the mark lit warm like the wall, and the name set huge in the
  footer with the mark drawn in LED pixels (`PixelMark`).
- Brand C, On the record: no photo; a printed paper grain on the page, the header and the footer,
  and a stamped seal ("Saved before the round · scored after") around the mark in the hero and the
  footer (`Seal`).
- Hero line A: "Played 12,000 times before it's played once." (the run count read from
  `params.sim.runs`), B: "Odds before the round. Receipts after.", C: "Find the gap.", each with
  one line saying what the site is. Never "AI": the model is team ratings plus a Monte Carlo
  simulation.

What each brand took from real sites (looked at 2026-12-14): PGL's site sets the event name on a
monochrome arena photo under fine scan lines, and its wordmark is drawn letters, not a font (A);
BLAST.tv gives every event its own key art and lets the art carry the page, while the site's own
frame stays plain (the event-led rule); ESL Pro Tour's pages lean on huge condensed type and big
photo planes (B's footer); broadcast packages keep one constant dark bar on every show and put
numbers on LED boards (A and B's frame, B's pixel mark). Liquipedia was behind a bot check in the
built-in browser and HLTV and bo3.gg were not opened (Claude in Chrome only): not used.

After the pick (step 2): delete `variants.ts`, `VariantSwitcher.tsx`, the losing brands' branches in
`Brand.tsx`, `SiteFooter.tsx`, `HomeHero.tsx` (COPY), `PageBanner.tsx`, `HomeParts.tsx`
(`OperatorBackdrop`'s scan) and theme.css (`[data-brand]` rules, `.scan`, `.led-glow`,
`.print-grain`), the losing image and its row in `docs/art.md`; then the `ui-reviewer` agent once,
and the rules into `docs/core/design.md` on a `core/*` branch (the frame rules above, the brand,
Market odds' win and loss colours for money won or lost).

## Review round 3, step 1c (2026-12-14): the header image (picked: c, one photo)

Picked from step 1b and built in: brand A, Arena (the % sight mark, the arena photo with scan lines
on the dark header, the footer and the site-wide banners) and hero line C, "Find the gap.". Brands B
and C, the other hero lines and `brand-led.webp` are removed.

The user found the header image "nice and subtle, but something not quite right". What was wrong,
measured on screenshots: the bar showed only the steel lattice of the truss (the lit spotlights sit
just below its crop), so at 68 px it read as scratches rather than light; scan lines on top of the
lattice doubled the texture; and every page stacked two unrelated crops with a hard seam under the
bar (the operator on home, the truss again on the site-wide banners, the event's art on its pages).

Options (`?head=` before the `#`, or the corner switcher; `variants.ts`):

- a: as in step 1b (for comparison).
- b Lights: the bar shows the lit spotlights, out of focus, without scan lines.
- c One photo (default): on a page with a top image (home, the site-wide banners, an event's
  banner) the bar has no photo of its own and sits on that image, which runs up under it behind a
  short dark fade: one photo per page, no seam; on an event's pages the event's art reaches the top.
  Pages without a top image (not found) fall back to b.
- d Plain: a dark bar without a photo; the arena stays in the banners and the footer.

The UI audit reads the see-through bar's text against the photo's dark ground through
`data-ground` (`scripts/lib/ui-measure.ts`), the way a banner's text is read against its section's
background colour. All four pass `npm run ui-audit`.

Picked: c (user, 2026-12-14, "C without a doubt"). Built in with the switcher removed; option b's
blurred lights stay as the header's own photo on pages without a top image. The rules are in
`docs/core/design.md`, "Brand".

## Review round 4 (2026-12-14): picked and built

The user's notes after clicking through rounds 1-3, then their picks from the options (dev-server
switcher, removed again). Built:

- Home hero: the title "MODEL vs MARKET", the first word in the model's orange, "vs" smaller,
  "MARKET" in ink (the user asked for "AI vs MARKET"; "AI" would be untrue, the model is ratings
  plus a simulation, so the word is one constant, `MODEL_WORD` in `HomeHero.tsx`, while the user
  decides). Under it two lines: "Our model's odds against the bookmakers." and "Value picks saved
  before each round." "Find the gap." and "Events followed" are gone.
- Hero numbers: "107 matches predicted", and "70%" "of our 70%+ favourites won" with "19 of 27 ·
  we said 76% on average" under it (Track record's calibration, worked out at build time in
  `site/src/lib/event-highlights.ts`, `confident`). The old "Favourite won 60%" said nothing about
  what it meant.
- "Our record" is off the home page: the user called the three variants tried (every match as a
  square, one big share on a bar, a scoreboard of three) bad. Track record keeps the full record.
- Season row: no visible scrollbar; the tiles drag sideways with the mouse (a press that moves more
  than 5 px is a drag and opens nothing) or a finger, and arrow buttons sit over the row's edges
  while there is more that way (`components/DragRow.tsx`). Keyboard: the tiles are links that scroll
  into view on focus; the arrows are buttons.
- Live box between events: an "Off air" card on the next event's art (dark in both themes), with
  "Nothing live right now." and "Next event starts 14 Jan." on their own lines and the days to go
  as the big number, linked to the next event.
- Upcoming and Finished on home: the event's art as a thumbnail, then the name, the dates and the
  place (city, country) on three lines; no team count. A finished event shows its winner's logo
  with the name under it instead of "Won by".
- Trophy instead of the line on finished cards: no trophy image with a usable licence was found.
  Liquipedia marks event images as fair use or used with permission, and a trophy is itself a
  copyrighted design. Organiser logos stay out; the art thumbnail was picked over the colour line
  and a cup drawn for the site.
- Footer: two lines, "Model predictions, not betting advice. Team logos belong to their teams."
  and "Data: Liquipedia (CC-BY-SA 3.0), Valve Regional Standings.", with links.
- Header: the theme button has no border.
- Event banner (live or finished): the facts line is only the place and the dates.
- Finished overview: the champion as a compact card (as wide as its content) with a gold top edge,
  a gold "Champion" label and a faint gold wash; the podium's first three steps in gold, silver and
  bronze (number and top edge; they had the win colour's step for the champion only); 5th-8th are
  logos and names in narrow columns without boxes; in "Model's predictions" each stage's count
  sits right after its squares.

Numbers checked against the pages before the options were built (PGL Singapore, the only event):
value picks 31 won, 29 lost, +14.8 units at margin-free odds; error 0.232 vs the market's 0.235 on
104 matches; favourites at 70% or more won 19 of 27, where we said 76% on average. Left out as
spin: per match the market was closer on 54 of 104; where model and market picked different
favourites the model was right 7 of 19; our title favourite before Stage 3 was MOUZ.

Checked for losses from merging: merging `origin/main` brought in only `docs/automation.md`, and
the site files differ from `feat/a2-site` only in this round's changes. The podium metals were not
lost; they had never been built (only the Teams top three had them).

## Review round 5 (2026-12-14): picked and built

Built straight away: the hero "AI vs MARKET" ("AI" is the user's choice, made knowing the model is
team ratings plus a simulation) with "AI model's odds against the bookmakers." and "Value picks
before each game."; the confident-calls share in the win green with "of our 70%+ favourites won" and
"19 of 27 games correct" ("our favourites" alone would overstate: all favourites won 64 of 107); the
thin line under the header on every page, over the banner image too (lost in the round 3 header
work, which made the border transparent over a photo); the champion card's captions on two lines
each (the title chance's place in our odds); a steel-blue, stronger silver step in the light theme;
no season row arrows on phones.

The home page's end, picked from three options (top teams, value picks, how it works; switcher
removed): **value picks** (`site/src/components/HomeValuePicks.tsx`). The running record (won,
lost, units, with what the units assume) beside the six latest picks of the newest event that has
any; the totals add up every event, backtests left out. The user's note with the pick: the empty
gap between the two halves, a complaint that had come back every round. So it is one centred block
only as wide as what it holds, each pick led by its result so nothing is pushed to a far edge; the
record sits above the picks below 1024 px, the picks go in two columns from 640 px, and each
pick is centred in its cell; heading and "Market odds" link are centred above and below. Checked by
the `ui-reviewer` agent, which found the gap still there below 768 px (fixed).

Seen by the reviewer and left for the user: the Market odds page shows each stage's record, not the
all-events total; the champion card on a finished event's overview is narrow with empty room to
its right.

## Review round 6 (2026-12-14): picked and built

The user's notes on the home page, answered and built (picks from options for the live card and
value picks; screenshots at 1440).

- Hero zoom: the hero is about 361 px tall at every width from 1280 px, and the photo (3:1) filled
  the whole width, so it showed 76% of its height at 1440, 57% at 1920 and 43% at 2560: the wider
  the window, the more zoomed in. Not a recent change (the hero's size has stood since round 3). The
  photo's box now stops at 1280 px, centred, its sides fading into the dark ground (`.hero-art`):
  85% of its height at 1280, 1440, 1920 and 2560.
- Header line: round 5 made it the frame's ink at 16% on every page (before: none over a photo, the
  dark `#24272d` on a page without one); it read as white. Now solid black on every page, in both
  themes (`.site-head`).
- Each fact once on the page: the next event's countdown was on the hero's button, the Live card,
  the Upcoming row and the season tile. Now only on the season tile; the hero's button says "Next:
  <event> →". The Live card between events (variant C of three; "Off air" dropped at the user's
  word): the next event's art with one line, "Nothing live until 14 Jan".
- Upcoming on home: the next three (the season row above shows them all), so a long list no longer
  stretches the Live and Finished columns into empty boxes. Two more real events from Liquipedia
  (BLAST Open Singapore 2027, IEM Rio 2027, with banners), so the season row overflows and scrolls
  at 1440 and 1920 with real data.
- Value picks (variant 1 of three: left-aligned, stat line with cards, a slip): heading with
  "Market odds →" after it, the picks read from the left with the result at each one's end, the
  record's numbers on its panel's axis, and in place of the units note "If you had bet 1 unit on
  every AI value pick." with "Counted at odds without the bookmaker's margin; real odds pay a
  little less." under it.
- Wording: "of our 70%+ favourites won" is now "of AI's 70%+ favourites won" ("19 of 27 games
  correct" unchanged). No other "our" or "we" in the hero or the value picks.
- Theme switch: a 280 ms cross-fade of the whole page (View Transitions), instant with reduced
  motion or in a browser without them; hovers stay instant.
- Found by the UI audit on the two new events' pages and fixed for every upcoming event: the
  "Before it starts" labels only alternated above and below the line, so three dates within nine
  days overlapped; `placeTimelineLabels` (`site/src/lib/upcoming.ts`) moves a label to the other
  side, or joins it to the one before ("26–28 Mar, Playoffs starts · Last day"). A city-state reads
  once ("Singapore", `placeName`); a group legend's run of places reads "4th–8th: out".
- After the `ui-reviewer` (once, home): the Finished column is as tall as its rows (one event left
  a 181 px empty block); the value picks rows share the panel's height (a 48 px empty strip); the
  record's numbers share one right edge inside the centred block; the "Value picks" heading at the
  page's section size (24 px); Upcoming's link says how many more ("3 more →"); the Live card opens
  the event whose art it shows. Seen and kept: the black header line barely shows over the home
  photo (it is the user's pick; it shows over the light pages' edge).

## Background levels (2026-12-22): picked (B, "Steps") and built

The user, on the Stage 1 bracket: match boxes too close to the background, "whatever is on top gets a
bit lighter", the same doubt about the light theme. Measured: the match boxes used the page's own
shade inside a panel in both themes, and in dark a panel was only 3.5 L* (lightness, 0-100) above the
page. Three options were shown on the real pages; the user picked B.

- B, Steps (picked): the page as it was, each level on it clearly lighter, in both themes.
- C, Charcoal: a greyer dark page (`#1a1b1f`) and a deeper light one (`#dbd9d2`). Not chosen: it needs
  paler orange and red to keep text readable, and its light page leans to the "dim" one.
- D, Lines: two shades, a box in a panel drawn with a line. Not chosen: busy with outlines.

The rules and values are in `docs/core/design.md`, "Background levels". The class names the level
(`bg-page`, `bg-panel`, `bg-box`; `bg-fill`, `over-hover` and `over-fill` for what lies over them), so
the old `paper` names are gone. Fixed with it: opened rows on Accuracy and Track record, chips that
vanished on a hovered team card, the champion card and the first podium step in light (they had the
page's shade), bar tracks in three different colours, a hover that went lighter on some things and
darker on others in light. `npm run ui-audit` fails on a wrong level or a step that is too small
(kind `level`), `site/src/lib/levels.test.ts` on the tokens and the class names.

## Light theme colours (2026-12-22): options waiting for the user's pick

The user: in light the green and the red of the bracket's % are hard to notice and close to the same
colour from afar; dark is easy. Measured: the finished-match % is mixed with grey, so its green is hardly more
colourful than plain grey text (chroma 0.053; dark 0.087), while its contrast is fine (7.2:1). The
loss red is also close to the model's orange. So the contrast check passes and the colours still blend.

| Option | Win, loss, model, live text | Bars, squares, arrows | Finished % |
| --- | --- | --- | --- |
| A Today | `#2a6248`, `#8f3328`, `#a63808`, `#b3262b` | the text colours | mixed 30% with grey |
| B Deeper | `#006835`, `#a70d2c`, `#a54200`, `#cb0a0e` | the text colours | the text colours |
| C Brighter | as B | `#008d44`, `#a70d2c`, `#d65a00`; close loss pale with an edge, upset with a ✗ | green `#007b3a`, red as B |
| D Chips | as B | as C | as B, on a chip tinted 20% green or 18% red |

- See them on any page: `?light=D` before the `#` (`http://localhost:5174/?light=D#/teams`), with a small
  switch at the bottom of the page; next to each other: `#/lab/light`.
- D is recommended: a fresh reviewer, shown shuffled pictures, put it first overall and from afar.
- Built in `site/src/lab/light.css` only (never in a normal build), so today's look is unchanged. Dark,
  the page, panel and box shades and the colour meanings stay. All text keeps 4.5:1.
- Proposed rules, for both themes, with the dark theme's own numbers as the yardstick (OKLCH chroma, OKLab
  distance): status colours at least 0.085 colourful; win to loss 0.155; a finished % to grey text 0.085;
  loss to model 0.06, loss to live 0.075, live to model 0.085; no status colour mixed with grey; match
  squares 0.08 apart as red- and green-blind viewers see them. Today's light breaks 8 of them.
- After the pick: the values move into `theme.css`, the squares and the chip into the components, the
  rules into `docs/core/design.md` (a `core/*` branch), the check into `levels.test.ts`, and the lab files go.
