# Scripts

Every script in `scripts/`, one entry each. Scripts run as `node scripts/<name>.ts` (Node runs
TypeScript natively; use `.ts` import extensions). Scripts that call Liquipedia need the contact from
`.env`: `node --env-file-if-exists=.env scripts/<name>.ts`. The npm commands (`check`, `validate`,
`coverage`, `ui-audit`, `dev`, `build`) are in `CLAUDE.md`.

- `research/vrs-form.ts <event> <YYYY_MM_DD>` → the event's team forms (Valve VRS match tables): `form/` in
  the event's folder (PGL Singapore 2026: `data/teams/form/`), so a finished event keeps its own
- `research/team-files.ts <event>` → lean `data/teams/<id>.md` (never overwrites)
- `research/liquipedia-rosters.ts <event | --teams id,id>` → dated rosters in `registry.json` (Liquipedia
  API); `--teams` works before the event has files, also for the next script
- `research/short-names.ts <event | --teams id,id>` → team short names (NIP, LVG) in `registry.json` (one Liquipedia
  API call); teams renamed for the event get `shortName` in its `teams.json`
- `research/team-logos.ts <event | --teams id,id>` → team logos (Liquipedia team template, scaled to 240x160) in
  `site/public/logos/` + `logo` in `registry.json`; a team renamed for the event (GOSH) gets its
  event logo in `logos/<event>/` + `logo` in its `teams.json`. Downloads only new or changed logos
- `research/import-map-stats.ts <file> <from> <to> Top50` → the window's `maps` folder (HLTV counts): `data/teams/maps/`
  for the first window (2026-08-21 to 2026-11-21), `data/teams/stats/<from>_<to>/maps/` for any other
- `research/import-veto-stats.ts <file> <from> <to> Top50` → pick and ban shares per map (HLTV,
  the same page and window as the map stats) in the window's `vetoes` folder
- `research/import-match-history.ts <file> <from> <to> <vrs YYYY_MM_DD>` → one row per map a team
  played (HLTV team matches page, LAN marked; opponents' VRS rank) in the window's `matches` folder
- `research/oddspapi-prematch.ts [pattern]` → tries the poller's pre-match reading on the CS2 matches coming
  up (all, or tournaments matching the pattern): margin-free chances, requests used (up to 5 of the
  month's 250). Prints only; for a check before an event or when the status says odds are missing
- `research/oddspapi-setup.ts [pattern]` → prints the OddsPapi plan, tournament ids and market ids. Not needed
  per event any more: the poller finds the tournament id and writes `marketOdds` itself
- `check-odds-flow.ts` → end-to-end check of the poller's pre-match odds step on made-up OddsPapi answers
  in a temp copy (part of `npm run check`)
- `backfill-market-odds.ts <event>` → OddsPapi closing lines in `benchmarks.json` for every logged
  result without one (the poller only looks at the last two days); once, after setting or fixing
  `marketOdds` mid-event
- `research/closing-lines.ts <from> <to>` → past Pinnacle closing lines (SharpXch when Pinnacle has
  none) for settled matches between registry teams, by 7-day windows (1 OddsPapi request each;
  price histories free), into git-ignored `.cache/closing-lines/lines.json` (OddsPapi's terms: no
  redistribution; margin-free probabilities only). Resumable; the tuning target for after the event
- `seed-event.ts <event> <YYYY_MM_DD>` → seeds, points and team forms of an event that has not started, from
  one of Valve's lists (one pool, best rank first); works on a draft; refused once a prediction is saved
- `event-check.ts [<event>] [--due] [--starter] [--commit]` → checks an event against Liquipedia and Valve's
  newest list (`docs/event-blueprint.md`): lineups, dates, teams, round 1, a draft's seeds. Writes its
  `check.json`, lineup adjustments (`data/model/modifiers.json`) and changed rosters. Run by GitHub
  Actions; by hand it needs the contact from `.env`. Exits 1 when a source failed or something needs fixing
- `check-event-flow.ts` → end-to-end check of the event check on made-up pages in a temp copy (part of
  `npm run check`)
- `research/lineup-effect.ts <folder>` → how teams do after a lineup change, from a copy of Valve's
  repository: the evidence behind the lineup table. Prints only
- `start-event.ts <event> [--check]` → sets a drafted event up for real once its start check passes (real seeds,
  a fresh check with nothing to fix, the rehearsal; else it says why and changes nothing): moves
  `data/drafts/<event>/` to `data/events/<event>/` (replacing `announced.json`), makes its model version
  the latest params, writes lean notes for new teams, builds the ratings, validates. Refuses stand-in
  seeds. Saves no prediction, commits nothing
- `build-ratings.ts <event> [--model <version>]` → every rating set the event uses (`data/ratings/current.json`,
  `data/ratings/sets/<set>/`; VRS prior + map stats, or the last rating of the set in `ratingStart.carryFrom`; once results exist it only adds missing teams). A new set is given to this
  event in `data/ratings/owners.json`; a set of another event is refused, also with `--force`; `--force` is refused once a prediction is saved
- `advance` happens automatically: when a Swiss stage finishes, the poller seeds its 8 advancing teams
  into the next stage (seeds 9-16; playoffs: seeds 1-8) and saves that stage's round 1 snapshot
- `score-stage.ts <event> <stage>` → score block in `data/events/<id>/accuracy.md`
- `simulate.ts <event> <stage> [--model <version>]` (prints odds; Swiss or playoffs) · `snapshot.ts <event> <stage>`
  (pre-round, once; the event's round 1 and round 2+ wait for the full draw unless `--engine-draw`)
- `replay-ratings.ts <event> --model <version> [--write]` → the early history points a named rating
  set never saved because it started mid-event (`data/ratings/sets/<set>/history/`, marked
  `replay`; `docs/model.md`, "Replayed history"). Checks first that the prior replays to every
  saved point and `current.json` exactly; writes only new files, and only with `--write`. Reads
  git history for when each result was logged. Done for set 0.4 on 2026-12-14
- `replay-stage.ts <event> <stage> [version ...]` → replays a stage's saved rounds with each model
  version and scores them (Brier, hits, map guesses); used before releasing a version (`docs/model.md`)
- `backtest.ts [--from <date>] [--series] [--v04] [--grid] [--scan] [--start-from <YYYY_MM_DD>]` → predicts each map (or with
  `--series` each whole series, with the veto) between history teams from the data before it and
  scores rating-build variants (`docs/model.md`, "Rating build")
- `log-odds.ts <event> <stage> <round> <teamA> <oddsA> <teamB> <oddsB> ... --source "<name>|<url>"`
  → margin-free bookmaker odds in `data/events/<id>/bookmaker-odds.json` for the Market odds page,
  decimal odds in git-ignored `local/market-odds.json` (never committed)
  (CSGOEmpire, read in Claude in Chrome on request; `log-odds` skill; the poller logs its own readings
  through the same code, `lib/round-odds.ts`). Each pair's kickoff comes from
  the stage's Liquipedia page (`--kickoffs` refreshes a logged round's kickoffs); afterwards it splits
  any unsplit prediction (`gap-parts.ts`) and builds the round's slips (`lib/round-slips.ts`)
- `gap-parts.ts <event> [--check]` → splits every saved prediction not split yet into its parts
  (pre-event rating, results, maps, news; `docs/model.md`, "Why the model differs from the market")
  in `data/events/<id>/gap-parts.json`, from the snapshot's own ratings and modifiers; a round whose
  rebuilt chance differs from the snapshot is skipped with a warning. The poller runs it after
  saving a snapshot and `log-odds.ts` before building slips · `--check` prints only
- `build-slips.ts <event> <stage> <round>` → one frozen batch of bet slips in
  `data/events/<id>/slips.json` from the round's value picks (`engine/bet-slips.ts`; real odds when
  saved locally) · `build-slips.ts <event> <stage> --replay` prints every round's slips (a check)
- `log-result.ts ...` (manual; `--forfeit <winning team>` for a match without a played decision) · `poll-liquipedia.ts <event>` (runs in GitHub Actions, event picked by date: `event-window.ts`; needs `LIQUIPEDIA_CONTACT`;
  Swiss stages, then the playoff bracket once Stage 3 has advanced; with no new result it still
  commits `status.md` when its stage, results, next matches or model version changed:
  `statusNeedsCommit` in `scripts/lib/status.ts`)
- `check-swiss-flow.ts` / `check-playoff-flow.ts` → end-to-end Swiss (Stage 1 → playoffs seeded,
  through the poller's own page handling) and playoff pipelines on made-up data in a temp copy (both
  run in `npm run check`)
- The three HLTV importers write each data window to its own folder (`scripts/lib/stats-window.ts`), so
  a finished event keeps the files it was predicted from
- `rehearse-event.ts <event> [--play <folder>]` → dress rehearsal of a drafted event (`data/drafts/<event>/`) in a temp copy:
  starts it like `start-event.ts` (stand-in seeds allowed), prints the ratings and odds (side by side when a stage scores versions alongside), then runs both
  flow checks above on the event's own format. `--play` instead plays the whole event with made-up
  results, a forfeit per stage and made-up odds, and leaves the copy in a new folder outside the repo;
  building there with `VITE_PREVIEW_AS_OF=<event>/<stage>-r<round>` shows its pages at that point
- `check-second-event.ts` → sets up a made-up second event next to the finished Major in a temp copy:
  the Major's ratings stay as they are, result ids never clash, and team stats from a newer data
  window leave the Major's alone (runs in `npm run check`)
- `check-history.ts <base> [head]` → fails when a saved snapshot was edited, renamed or deleted, or a
  result removed, between two commits (no head: the working tree); `.github/workflows/guard.yml`
- `merge-window.ts <event>` → "safe to merge a poller PR now?": live or about-to-start matches
  from the running stage's Liquipedia page (exit 0 safe, 2 not)
- `check-docs.ts` → doc findings that depend on today (routines whose dates are all past), for the
  weekly checkup; the date-free doc checks are tests in `npm run check`
- `install-launchd.ts pull` (Mac sync of cloud results) / `--uninstall <pull|poll>`
- `event-window.ts [<event>]` → with an event: exit 0 while its keep-alive window is open (3 days
  before a stage to 1 day after it), else 1; the poll loop uses it to end its chain. Without one:
  prints the event the poller follows today (counting `LATE_DAYS` after a stage's end), exit 1 when
  none (`docs/automation.md`)
- `pull-latest.ts` → the Mac's local sync: fast-forwards main to what the poller pushed and mirrors
  the cloud run status into `.cache/sync-status.json` (run by launchd, `install-launchd.ts pull`)
- `readme-screenshots.ts [--no-build]` → `docs/images/*.png` (the README's screenshots: builds the
  site, dark theme, 1440x900; re-run after a visible site change)
- `art-webp.ts <image.png> <event-id> [--quality 0.72]` → `site/public/art/<event-id>.webp` (an
  event banner from the local image generator, compressed by Chromium; `docs/art.md`)
- `validate.ts` → `npm run validate` · `ui-audit.ts` → `npm run ui-audit` (measures the built site, then a states build, `site/.env.states`, for the pages only those states show: an event live, a backtest, an announced event; opens folded extras, `[data-more]`, before measuring; text on a photo that is not its ancestor is measured against the ground the element names in `data-ground`; fails on a background level in the wrong place or too close to the one under it (`level`; docs/core/design.md, "Background levels"), on empty gaps, two neighbours in a row at least 96 px and 25% of a box 400 px or wider apart, skipping charts marked `data-chart` and listing gaps marked `data-spread="<reason>"` as warnings, on a box at least 96 px and 25% taller than what it holds, and on lines over 85 characters; warns about a block that ends at least 160 px and a third of the row above its neighbour, and about a gap in a box under 400 px that is not a column of numbers; writes `<page>-<width>-<theme>-gaps.png` with failures boxed in red, warnings in amber; limits in `scripts/lib/ui-measure.ts`) (`CLAUDE.md`, "Commands")
- `build-swiss-fixtures.ts` / `build-playoff-fixtures.ts` → replay fixtures of past Majors for the
  engine tests (`engine/swiss/fixtures/`, `engine/playoffs/fixtures/`) from Liquipedia (cached)
