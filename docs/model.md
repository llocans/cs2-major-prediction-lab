# Model spec (v0.1.0)

Principles: `docs/core/model-principles.md`. Parameters: `data/model/params.json`. Code: `engine/`.

## Ratings

Each team has a map-level rating `r` and an uncertainty `rd` (Glicko-style), on a logistic scale where
400 points = 10:1 odds (`params.scale`, the same scale Valve's VRS uses: `model/glicko.js` in the
standings repo, "rank delta of 400 points = 90% chance of victory").

### Prior (cold start)

`r = base + perVrsPoint × (vrsPoints − vrsCenter)`

VRS points are a _series_-level Elo (Valve runs Glicko with a fixed RD of 75, i.e. Elo). For a Bo3, the
series win probability `P = p²(3 − 2p)` has slope 1.5 at p = 0.5, so a map-level gap is about 1/1.5 ≈ 0.67
of the series gap. We use `perVrsPoint = 0.6` (slightly flatter, because VRS also rewards factors that are
not strength). `rd = prior.rd` (60). Teams with fewer than `coldStartSeries` (8) series against VRS
top-50 teams in the last 6 months (from Valve's VRS match tables) get `coldStartRd` (110). With the
2026-11-02 VRS data that is Chinggis Warriors (0) and FlyQuest (7); DENDELE (30) and Lynn Vision (16) have
enough tier-1 series.

### Map strength

Per team and map, an `offset` from the team rating, with its own `rd` and sample size `n`:

- From research: maps won `won_m` of `n` played on the map, and the overall map win rate `w` in the same
  window. The map rate is shrunk toward `w` with `shrinkMaps` pseudo-maps:
  `w_m = (won_m + shrinkMaps·w) / (n + shrinkMaps)`
- `offset = 400·log10(w_m/(1−w_m)) − 400·log10(w/(1−w))`, clamped to ±`maxOffset`.
- `rd_map = newMapRd × sqrt(shrinkMaps / (n + shrinkMaps))`. A map with no data (Cache) has offset 0 and
  `rd_map = newMapRd` (80: roughly the spread of real map offsets, so missing data widens, but does not
  flatten, predictions).
- A map with no games at all in a sample of at least `unplayedMinMaps` (15) maps is most likely the
  team's permanent ban: offset `−unplayedPenalty` (−40) with `rd_map = newMapRd`. Smaller samples say
  nothing, so those maps stay at 0.
- Modifiers (`data/model/modifiers.json`) add `delta` to a team (or one map), clamped to
  ±`modifiers.maxAbs`, and only until `expires`. Lineup changes get theirs from one fixed table, by script
  (`docs/event-blueprint.md`, "Lineup changes").

### Rating build (v0.3.0 on)

A version with `ratingBuild` takes its map offsets from the per-map team histories in
`data/teams/matches/` (`engine/ratings/history-strength.ts`) instead of the flat map stats. The
rating itself stays the VRS prior. Each part has a neutral value, so each can be switched off alone:

- **Weight per map:** `0.5^(age / halfLifeDays)` (age in days before the window end) ×
  `onlineWeight` for an online map × `oldLineupWeight` for a map played before the team's current
  lineup was complete (the latest join date of its current players in `registry.json`; stand-ins and
  coaches do not count). `maxOpponentRank` drops maps against teams ranked worse (v0.2's map stats
  used the top 50 only).
- **Residual per map:** won (1) or lost (0) minus what was expected: with `opponentStrength` the
  win chance from the two teams' VRS points (an opponent missing from the standings counts as
  `unrankedPoints`), else the team's own weighted win rate.
- **Offset:** (mean residual on the map − mean residual over all maps) × `4·scale/ln10` (rating
  points per unit of win chance near 50%), × `W/(W + shrinkMaps)` with `W` the map's total weight,
  clamped to ±`maxOffset`; `rd_map = newMapRd × sqrt(shrinkMaps / (W + shrinkMaps))`. The unplayed
  map rule is the same as above.
- **Cold-start penalty:** `coldStartPenalty` rating points off a team with fewer than
  `coldStartSeries` tier-1 series (0 = off).
- **Round margins (v0.4.0 on):** with `roundMargin`, each map's residual (and form step) is
  multiplied by the rating update's margin factor `1 + roundDiffWeight·(diff/13 − 0.5)`, so 13-2
  counts more than 13-11.
- **Form since the VRS date (v0.4.0 on):** the VRS points are from the standings date of the form
  tables (2026-11-02 for PGL Singapore), so later results are missing from the prior. With
  `formK`, the team's maps from that date to the window end move its rating in date order like a
  live update: `formK × (result − expected) × margin`, expected from its running rating against
  the opponent's VRS prior (`formDelta`).

**Evidence for v0.3.0's values (2026-11-29).** `scripts/backtest.ts` predicts every map two history
teams played against each other from 2026-09-21 on (295 maps) from only the 90 days before it, with
each team's and opponent's VRS points from the last standings Valve published before the match (the
map is given: this tests ratings and offsets, not the veto). Weights are scaled to average 1, so
they set how much each map counts against the others while the shrinkage still sees the real number
of maps (as with v0.2). Brier: rating gap only 0.274; v0.2-style flat top-50 counts 0.283; flat
counts over all opponents 0.283; with opponent strength, online weight or lineup weight 0.282-0.283;
recency alone 0.283; all four 0.282. So the four parts are about neutral on single maps. Two
findings beyond v0.3: on these maps the VRS gap is too steep (Brier falls to 0.249 at a quarter of
today's `perVrsPoint`), and three months of map offsets do not beat no offsets (more shrinkage
helps). Neither carries over to the Major: replays with a flatter VRS gap scored Stage 2 at 0.225
against 0.193 (21 matches), so both existing weights stay (a series backtest is open in
`docs/roadmap.md`). Replays (Stage 1, 33 matches; Stage 2, 21): v0.2.0 0.241 and 0.193, v0.3.0
0.238 and 0.196; Bo1 top map in Stage 2 8 against 6 of 20; level within noise. A cold-start
penalty of 25 scored Stage 1 worse (0.245 against 0.241 in a first run; little-data teams did
better than their ratings there), so it stays 0. `unrankedPoints` is 500: the weakest ranked
opponent in the histories has 522 VRS points, so an unranked one counts as weaker. A grid over
half-life (30-120 days), online and lineup weight moved Brier by less than 0.003; v0.3.0 takes the
middle (45 days, 0.5, 0.5). v0.3.0 is level with v0.2.0, not better. Known limit: lineups come from the registry's dated
rosters; a team whose roster has only four dated players, or a change after 2026-11-21, keeps the
older lineup date.

**Evidence for v0.4.0 (2026-11-29).** `scripts/backtest.ts --v04` (maps) and `--v04 --series`
(116 series between history teams since 2026-09-21, grouped from the maps, format from the
winner's map wins; each simulated with the Major's veto rules over every veto and only earlier
data; veto habits off, as their shares cover the whole window) score each candidate, and Stage 1
and 2 replays score it on the Major. Form counts maps after the standings date (that day may
already be in the VRS points). Brier:

| | Series (116) | Maps (295) | Stage 1 (33) | Stage 2 (21) | Major (54) |
|---|---|---|---|---|---|
| v0.2.0 | 0.303 | 0.283 | 0.241 | 0.193 | 0.2223 |
| v0.3.0 | 0.303 | 0.282 | 0.238 | 0.196 | 0.2217 |
| v0.3 + round margins | 0.303 | 0.282 | | | |
| **v0.4.0** (+ form k 16, margins) | **0.295** | **0.278** | 0.245 | 0.187 | 0.2224 |
| form k 24, margins | 0.291 | 0.277 | 0.249 | 0.185 | 0.2241 |
| form k 32, margins | 0.288 | 0.276 | 0.253 | 0.183 | 0.2258 |
| slope 0.5, form k 32, margins | 0.279 | 0.272 | | | |
| slope 0.4, form k 32, margins | 0.272 | 0.268 | | | |

Form since the VRS date is the new input that helps on every history test, at every VRS slope;
round margins add a little; map offsets stay about neutral. On the Major the picture is split:
form makes Stage 1 worse (0.245 against 0.241; Stage 1 had many teams with little tier-1 data) and
Stage 2 better (0.187 against 0.193), and a stronger step widens both. A flatter VRS slope and a
stronger form step win the history sets (top-24 teams against each other, where the VRS favourite
won 53% of series) but lost on the Major in earlier runs (Stage 2 0.197-0.209), so v0.4.0 keeps
the slope (no existing weight changes) and takes the form step that is level on the Major (0.2224
against 0.2223 over 54 matches; v0.2.0, v0.3.0 and v0.4.0 all within noise) and better on the
history sets: rule 7's test (no harm on the finished stages, the old versions alongside). With
form, NAVI (IEM Beijing winners) rose 40 points and The MongolZ 33; PARIVISION fell 34 and Legacy
33; teams without maps after 2026-11-02 did not move.

### Map win probability

`Δ = (r_A + off_A,m + mod_A) − (r_B + off_B,m + mod_B)`
`g = 1 / sqrt(1 + 3q²·σ²/π²)` with `q = ln10/400` and `σ² = rd_A² + rd_B² + rd_A,m² + rd_B,m²`
`p = 1 / (1 + 10^(−g·Δ/400))`

Uncertainty therefore pulls predictions toward 50% (cold-start teams, new maps).

### Teams joining later stages
Invited teams of Stages 2 and 3 get the same VRS prior (or their carried rating, "Starting the next
event"). Once an event has results,
`scripts/build-ratings.ts` only adds teams missing from `current.json` and keeps every existing rating
(`--force` rebuilds everything from the prior). It does this for every rating set the event uses
("Model versions"); a named set adds missing teams to its `prior.json` and re-applies the results.

## Veto model

Follows the exact steps in event config (`veto.bo1`, `veto.bo3`). Each team values a map by its own
advantage `Δ_m`. On a ban it removes a low-advantage map, on a pick it takes a high-advantage map, by
softmax with `veto.temperature` (25 rating points) so the veto is not perfectly predictable. The higher
seed chooses Team A or B by evaluating both options greedily and taking the better one. Sides are not
modeled. The remaining map is the decider.

**Ban and pick habits (v0.2.0 on).** With `veto.habits`, each step mixes that softmax with the team's
real habit: its HLTV "Ban %" or "Pick %" per map (`data/teams/vetoes/`, the same page and window as
the map stats). The chance of map `m` is `(1 − w)·softmax_m + w·share_m / Σ share` over the
remaining maps, with `w = habits.weight × n / (n + habits.shrinkMaps)` for a team with `n` maps in the
window. Every share gets a 1-point floor, so no map is ruled out and a step whose shares are all 0
does not jump to strength alone. A map the team never played counts as a full ban share (100) and no
pick share when the team has at least `maps.unplayedMinMaps` (15) maps, the same rule as the map
strength penalty; in a smaller sample its absence says little, so it gets the team's average ban
share. A team without veto data (FlyQuest) uses strength alone.

v0.2.0: `weight` 1, `shrinkMaps` 5 (58 maps → w = 0.92, 6 maps → 0.55), data window 2026-08-21 to
2026-11-21 (`habits.window`; veto stats from another window are refused, so re-importing never
changes what a version means: a new window needs a new version). Chosen on the Stage 1 replay
(rounds 1-4, 26 matches; the window ends before Stage 1): the chance given to the maps actually
played rose from 10.0% (v0.1.0) to 24.6% (random: 14%), the Bo1 top map from 2/20 to 10/20, Brier
from 0.249 to 0.242 (hits 15 → 14 of 26: the Brier gain is within noise; the map gain is the real
evidence). Weaker weights gave less (0.8: 18.9%, 8/20; 0.7: 16.9%, 4/20), so the weight sits at its
upper bound and is untested out of sample; v0.1.0 runs alongside to check it on Stages 2 and 3.

## Rating updates (after each real match)

Per map played, with `E` = expected map win probability and `s` = 1 or 0. `E` uses the same
strengths as the prediction, including the modifiers active on the match day, so a result is judged
against what was actually predicted (modifiers themselves are never changed by results):

- Margin factor `mult = 1 + roundDiffWeight × (min(|roundDiff|, 13)/13 − 0.5)` (0.75..1.25 by default).
- `K = k × formatWeight[format] × mult × (rd / prior.rd)²`; Bo1 maps count `0.75`, Bo3/Bo5 maps `1`.
- `r += K × (s − E)`; map offset `+= 0.5 × K × (s − E) × (rd_map/newMapRd)²`, `n += 1`, `rd_map` recomputed.
- `rd = max(minRd, 1/sqrt(1/rd² + q²·g²·E(1−E)))`.

**Forfeits.** A match a team forfeited, or that was awarded or overturned (`forfeit` in `results.json`),
counts for the standings, the pairing and the bracket, but moves no rating, not even for maps finished
before it was called off, and is left out of every score of our predictions, value picks and slips. When
only a map was given away (`forfeitedMaps`), the match counts as usual and the maps really played move
the ratings. Decided by the user (2026-12-22), as no source settles it for map ratings: PGL's rulebook only says who
gets the win, and Valve's published ranking code treats forfeited matches like others in its win/loss
rating (its model folder, commit 5b54394), a rating without maps.

## Simulation

Monte Carlo over the rest of the stage from the real results: `sim.runs` = 12,000 runs, seeded
(`sim.seed`). 10,000 runs would give a worst-case standard error of exactly 0.50 pp (at p = 0.5); 12,000
gives 0.46 pp, under the 0.5 pp target. Each run pairs rounds with the Valve rules, picks the format per
match, runs the veto, and plays map by map.

Outputs per team: P(3-0), P(advance), P(0-3), P(eliminated), simulated; per known match: P(team A
wins), **exact**, not counted from the runs. `seriesWinChance` (`engine/series.ts`) takes the same veto
roles as a run, walks every veto the softmax veto can produce with its probability (`vetoOutcomes` in
`engine/veto.ts`; at most 7·6·5·4·3·2 = 5,040 paths), and sums the series chance over them. So match
odds carry no sampling noise, and a page that re-simulates (the Stage page in the browser) shows the
same match odds as the saved snapshot. The standard error covers the team odds only. Before
2026-11-25 match odds were counted from the runs (±0.4 pp); Stage 1's R1-R4 snapshots keep those
numbers (snapshots are never edited). From 2026-11-27 each match also carries the veto's chance of
every map in every map slot (`maps`, from the same veto paths: `mapSlotChances`), so map guesses can
be scored from the snapshots alone (Track record); Stage 1's snapshots have none.

Map win probabilities are always computed in one fixed team order (alphabetical) and the other order
is `1 − p`, so a simulation never depends on which pairing happened to be evaluated first. The same
goes for the order of a round's matches: announced pairings that are the Valve rules' pairings listed
in another order (a Liquipedia page) are simulated in the rules' order, so the poller's snapshot and
the site's own run draw the same random numbers and give the same team odds.

### Whole event (playoff and title odds)

`engine/simulate-event.ts`, chain built from config by `engine/event-chain.ts`. In every run of the
current stage, the stage's 8 advancing teams (final mid-stage seed order) become seeds 9-16 of the next
stage (via `advanceTo`), behind its directly invited teams (seeds 1-8, pre-event seed order); that stage
is played from round 1, and so on; the last Swiss stage's 8 advancing teams are the playoff seeds.
Outputs per team in the event: P(playoffs), P(title). The later stages draw from a second random stream
(`sim.seed` xor a constant), so the current stage's odds are exactly those of the stage-only simulation.
Title odds are left out when a playoff format has no veto procedure in config. Formats whose veto is
`unverified` are reported with the odds (UI note, `snapshot.unverifiedVeto`).

Cost: about 7 s for 12,000 runs from Stage 1 (three Swiss stages and the playoffs per run), less later.

### Playoffs

`engine/playoffs/`. Single elimination from the event config: round-1 pairs of seeds (`bracket`, in
bracket order: winners of pairs 1 and 2 meet, then 3 and 4), `format.default` for every match except
the final (`format.final`) and the third-place match (`format.thirdPlace`, when `thirdPlaceDecider`).
Seeds are the final Stage 3 mid-stage seed order (Valve). In every match the higher seed is Team A
for the veto-role choice, as in the Swiss stages; matches are played map by map through the same
veto and series code. Real results are matched to bracket slots by pair (a pair meets at most once),
and a result that fits no slot is an error. The Monte Carlo uses the same `sim.runs` and seed.

Outputs per team: P(semifinal), P(final), P(title), P(third place, when there is a decider); per
match with both teams known: P(higher seed wins).

The Bo5 grand-final veto is unverified for PGL Singapore (`veto.bo5.unverified`; see `docs/rules.md`).

## Confidence and reasons

- Match confidence from `σ` (combined rd) and `|p − 0.5|`: **high** if σ < 110 and |p − 0.5| ≥ 0.15;
  **low** if σ ≥ 150 or |p − 0.5| < 0.05, or if either team has little tier-1 data (rd ≥ 100: one
  team's solid data must not hide the other's lack of it); otherwise **medium**. The Market odds page
  reads older snapshots with the same rule.
- Reasons name the largest contributors: rating gap, the expected maps from the veto, active modifiers,
  and uncertainty.

### Why the model differs from the market

Every saved match prediction is split into parts (`engine/gap-parts.ts`), rebuilding the series
chance for teamA layer by layer from the snapshot's own inputs:

1. **rating:** the pre-event rating only (VRS, form, cold start; a named set's `prior.json`, the
   default set's last `prior` build), every map offset 0, no modifiers;
2. **results:** plus this event's results (the rating at prediction time);
3. **maps:** plus the map offsets, so the veto and the maps it leads to count;
4. **news:** plus the modifiers active that day. This is the full model.

The rd is the one at prediction time in every layer, so only the means change. For the picked side
the gap over the market splits into four **terms** that add up to it exactly (`gapTerms`): the
pre-event rating minus the market, then what results, maps and news each add on top (a term can be
negative: that part works against the pick). A pick's **reason** is the term that adds the most
(`pickReason`): a rating reason is a different view of the teams' strength, a later part is a
reason the market may have missed. `scripts/gap-parts.ts` stores the splits in
`data/events/<id>/gap-parts.json` (the ratings saved at the snapshot's `ratingsAsOf`, the
modifiers committed at its `createdAt`); the last layer must equal the snapshot's chance, else the
round is left unsplit. Stage 1 rounds 1-4 (v0.1.0) are: their chances came from code since changed.
On the Market odds page a tap on a picked match shows its reasons as tags (`reasonTags`): every
term of at least 3 points toward the pick, strongest first ("Stronger on paper +23", "Form at this
Major", "Better maps", "Team news"), or only the strongest when all are smaller; then grey tags for
terms of 3+ points against it, worded the other way round ("Worse form at this Major −10"). Each
tag is rounded on its own, so the tags need not add up to the shown gap. `score-stage.ts` scores
picks by their main reason for `review-stage`.
The model never reads market odds; this is scoring only.

## Scoring and retuning
- `engine/track-record.ts` compares each round's snapshot with the results: hit or miss, upsets (the
  winner had under 40%), Brier per match and round, calibration, and pre-stage advance odds once the
  stage is complete. Each event's Accuracy tab, the site-wide Track record page (`#/track-record`,
  every event added up in `site/src/lib/track.ts`; backtests are left out of its totals) and
  `scripts/score-stage.ts` all use it.

- Per stage: Brier score of match predictions, calibration in 10-point bins, compared with "higher VRS
  wins", 50/50 and the market benchmark. Written to `data/events/<id>/accuracy.md`.
- Retune cap: after one stage, no weight in `params.json` may change by more than
  `retuneCapPerStage` (10%) of its value. Larger changes need backtests on past Majors. All parameter
  changes go through a PR.

## Model versions

Each stage runs on one model version and may score older versions next to it on the same matches
(`docs/core/model-principles.md`, rule 7: a new input starts with a new stage, next to the old
version). Stage 1 of PGL Singapore is the test run of v0.1.0; Stage 2 runs v0.2.0; Stage 3 and the
playoffs run v0.4.0 (rating build from match histories with form since the VRS date and round
margins, rating set `0.4`), with v0.2.0, v0.3.0 (rating set `0.3`) and v0.1.0 scored alongside. `params.json` is the latest version, which is not always the one a
stage runs on.

- `data/model/params.json` is the latest version; `data/model/archive/<version>.json` keeps every
  older version a stage still runs on or scores alongside, and a new version waiting for its event. The event config names them per stage:
  `"model": { "version": "0.2.0", "alongside": ["0.1.0"] }` (no `model`: the latest).
- The poller, `simulate.ts` and the site's in-browser simulation all use the stage's own version.
  An alongside version gets its own pre-round snapshots in
  `data/events/<id>/snapshots/alongside/<version>/` (same schema, saved at the same moment, never
  edited), so both are scored on the same results. `simulate.ts <event> <stage> --model <version>`
  prints an alongside version's odds.
- **Rating sets.** Each version reads and updates the ratings of its rating set (`ratingSet` in
  its params). Versions without one share the default set, `data/ratings/current.json` and
  `history/` (v0.1, v0.2). Versions in one set must rate teams the same way (scale, prior, maps and
  update rules; `engine/model-version.ts` refuses otherwise, for every known version) and may
  differ only in what turns ratings into a prediction: veto, simulation, confidence. A version that
  rates teams differently gets its own set in `data/ratings/sets/<set>/`: `prior.json` (its
  pre-event build), `current.json` and `history/`. A named set lists the results it has applied
  (`applied`), and the poller applies every logged result it has not (after the default set's
  update, which cannot catch up and so goes first), so a set that missed a poll catches up on the
  next one. A failure in a set used only alongside is reported and never stops the poller, and its
  version's alongside snapshot is skipped while the set is behind (snapshots are never edited); the
  stage's own set and the default set must update. Another stage's broken `model` entry is a
  warning while results are logged. `build-ratings.ts <event>` builds every set the event uses (`--model <version>`: that
  version's set only); for a named set it is the prior with every logged result applied in order,
  so a set started mid-event holds the same results as the default set. Snapshots, `simulate.ts`,
  `replay-stage.ts` and the site read the ratings of the version they show. A replay of a version
  in another set than the snapshot's uses that set's history for its alongside snapshot, else the
  set's prior with every result logged before the round.
- **One event per rating set.** An event's pages keep reading its ratings after it ends, so
  `data/ratings/owners.json` names the one event that may write each set. `build-ratings.ts` gives a
  new set to the event it builds; it and the results pipeline refuse a set of another event before
  writing anything, and `npm run validate` reports it. So the next event needs a model version with
  its own `ratingSet`. A set remembers applied results by match id, so ids start with the event id
  (`engine/match-id.ts`; PGL Singapore sets `matchIdPrefix: ""` and keeps its old ids).
  Each HLTV data window has a folder of its own (`scripts/lib/stats-window.ts`), and a version reads the
  window its params name, so a newer read never touches a finished event.
  `scripts/finished-major.test.ts` fails when the finished Major's ratings, result ids or rebuilt
  playoff predictions change.
- **Starting the next event: carry on (decided by the user, 2026-12-22).** With `ratingStart.carryFrom`,
  each team starts from its last rating in that set (rating, uncertainty, map offsets); a team it never
  rated gets the prior. `0.5.0` (`data/model/archive/`) does this for PGL Bucharest 2027 from the Major's
  final ratings (set 0.4), and equals v0.4.0 in every other parameter. B8, BBL and Betclic Apogee are
  new: they get the prior (VRS points, map offsets and veto habits from their HLTV pages, read
  2026-12-23 for the same window as everyone else's). The window ends before the VRS list that seeds the
  event, so they get no form step: that list already holds those results. Nothing runs on it until the event
  is set up from its draft (`data/drafts/`); once its ratings are built, it becomes
  `params.json`.
  `carryFrom` names one set: the version for the event after this one must name this event's set (0.5).
  The other way was a fresh start: every team from the newest VRS list. Evidence (2026-12-22,
  `backtest.ts --series --from 2026-10-06 --start-from 2026_09_07`, 98 series, veto habits off, same
  step for both): Brier 0.278 carried on from the 7 Sep VRS list, 0.300 from the newest list plus results
  since (difference -0.022, 95% range -0.047 to +0.001, so it could be luck; level on the last 30
  series), 0.313 from the newest list alone, the nearest to a real fresh start
  (range and last-30 figures worked out separately, the script does not print them). All three are worse
  than always saying 50% (0.250), so the test says little about how good either start is. Carrying over between
  two events could not be tested: we have one event. So: not worse, not proven better, and chosen for
  low risk. A carried rating does not know about a lineup
  change: the fixed lineup table does (`docs/event-blueprint.md`). Known gap: games between two events do not
  count yet (`docs/roadmap.md`, "PGL Cluj-Napoca").
- **Replayed history.** A named set started mid-event saves its first history point with every
  result so far applied at once, so it has no points for earlier results. `replay-ratings.ts
  <event> --model <version>` fills them in once: the prior, dated at the default set's last
  pre-event build, then one point per poll that logged those results, dated when it logged them
  (the default-set history file of the commit that added the result; two results of one poll share
  a point). Each carries `replay` (results file and prior, model version, date made). It writes
  nothing unless replaying the prior through every saved point gives them back exactly and the
  last replayed point equals the first saved one. The prior point's date is borrowed (the set's
  `prior.json` was built on 2026-11-29 from data up to its build window's end, before the event);
  only its order matters. Run once: it exits when the set already has replayed points, since the
  modifiers it replays with may be cleaned up later. Set 0.4 (PGL Singapore): replayed 2026-12-14,
  54 results of Stage 1 and 2 from 2026-11-21, all 47 saved points reproduced (difference 0).
- The Track record page shows each stage's model version and, when an older version runs
  alongside, one bar per version of its Brier score on the same matches; the Accuracy tab adds
  favourite won and Bo1 map guessed (`versionScores` in `engine/track-record.ts`). `score-stage.ts` scores the stage's own version
  only. An alongside snapshot that fails is reported and skipped; it never stops the poller.
- `node scripts/replay-stage.ts <event> <stage> [version ...]` replays a stage's saved rounds with
  each version, from the ratings, earlier results, modifiers and draw each snapshot had, and scores
  them: Brier, hits, the mean chance the veto gave the maps actually played, the Bo1 top map, and
  "Bo3 maps": the mean chance the veto left each of a Bo3's three maps (both picks and the
  decider, from the result's `decider`) in the series, in any order (random 43%).
  Replaying the version a snapshot was made with gives its numbers back (Stage 1, v0.1.0: same
  Brier and hits, match odds within 1.2 pp because rounds 1-4 counted match odds from the runs).

Releasing a version: copy `params.json` to `archive/<old version>.json`, change `params.json` and
bump its `version`, set the next stage's `model` to the new version with the old one alongside, run
the replay on the finished stages, and merge before the previous stage's last match ends (the
next stage's round 1 snapshot is saved the moment it finishes).

## During a stage

What stays fixed while a stage runs, what moves, and what happens when it ends. A change to anything
in the first list starts with the next stage, never mid-stage, so a stage's record comes from one
set of rules.

**Fixed for the whole stage**

- **Model version:** the stage's `model` in the event config (Stage 2: v0.2, with v0.1 scored
  alongside; Stage 3 and the playoffs: v0.4, with v0.2, v0.3 and v0.1 scored alongside). A new version needs its own stage ("Model versions" above).
- **Pick rule and slip rule:** the stage's `marketRule` (minimum edge, little-data skip, `slips`).
  `npm run validate` refuses a stage with market odds but no rule.
- **Saved predictions:** one snapshot per round (and one per alongside version), saved before the
  round once its full draw is listed, or at the latest just before its first results. Never edited
  (the `guard-edits` hook blocks it, `docs/automation.md`).
- **Bet slips:** each odds reading adds one batch to `slips.json`; earlier batches are never changed,
  and `log-odds` refuses to re-log a pair that is already in a slip.

**Moves during the stage**

- **Ratings:** updated after every real result by the poller (about every 15 minutes while matches
  run), so each round's prediction starts from all earlier results.
- **Modifiers:** the event check sets them from the lineups, morning and evening, and the news runs
  add what Liquipedia does not show yet (`docs/event-blueprint.md`). They affect only rounds not yet saved.
- **Market odds:** the poller reads them when the round's prediction is saved, and again an hour before
  the first kickoff (`docs/sources.md`, "Bookmaker odds"); kickoff times come from the Liquipedia stage
  page. Each reading builds slips from the picks not in one yet.
- **Live page:** the bracket odds, Advance, Playoffs and Title are simulated in the browser from the
  current ratings and results (cached until either changes).

**When the stage ends** (all its matches played)

1. The poller seeds its 8 advancing teams into the next stage and saves that stage's round 1
   snapshot with the next stage's own `model` (and its alongside versions). A new version must be
   merged before the previous stage's last match.
2. The finished stage's page locks: its status says Final, the table shows Playoffs and Title from
   that round 1 snapshot in the finished stage's own version, and the team panel shows the odds from
   before the stage with the outcome. So the next stage must keep the finished stage's version in
   `alongside` (or as its main version), or the lock has nothing to read and the page stays live.
3. The stage review routine scores the stage and may propose capped changes for the next stage
   (`docs/automation.md`).
