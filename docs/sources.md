# Sources

Checked 2026-11-21 from this machine (Claude desktop app).

| #   | Source                                                               | Use                                                     | Access                                                                       |
| --- | -------------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1   | HLTV.org                                                             | Results, map stats, player ratings, H2H, rankings, odds | **Interactive only**. Stats pages: Claude in Chrome (the built-in Browser pane loops on Cloudflare's check). Web fetch: 403. Never in scheduled runs |
| 2   | Liquipedia                                                           | Brackets, roster history, results                       | **MediaWiki API only** for automation (rules below)                          |
| 3   | bo3.gg                                                               | Detailed match and map stats                            | **Interactive only**, Browser pane (fetch returns an empty JS shell)         |
| 4   | Valve Regional Standings                                             | VRS points and rosters (rating prior)                   | `gh api repos/ValveSoftware/counter-strike_regional_standings`               |
| 5   | Valve rules repo                                                     | Major rules                                             | `gh api repos/ValveSoftware/counter-strike_rules_and_regs`                   |
| 6   | PGL (pglesports.com)                                                 | Official schedule, bracket, rules                       | Browser pane only (fetch: JS shell). pgl.gg: Cloudflare 525                  |
| 7   | News: Dust2.us, Sheep Esports, Dexerto, Dot Esports, pley.gg, Strafe | Rosters, interviews                                     | Web fetch                                                                    |
| 8   | OddsPortal                                                           | Market odds (benchmark only)                            | **Interactive only**, Browser pane: decline cookies, open each match by clicking it on the event page (direct match URLs render no odds) |
| 9   | OddsPapi (oddspapi.io)                                               | Odds before each round and closing lines, automatic (benchmark only) | REST API, free plan (250 requests a month), key `ODDSPAPI_KEY`; budget below |
| 10  | CSGOEmpire (csgoempire.com/match-betting)                            | Odds for the Market odds page, by hand (fallback; PGL Singapore 2026) | **Interactive only**, Claude in Chrome, read-only, no sign-in needed. Never automated |

### Market odds (benchmarks.json)

**Automatic:** the poller, at most every two hours and only when a result from
the last two days has no benchmark, reads the event's settled fixtures from OddsPapi (1 request of the
free plan's monthly allowance) and each new match's historical odds (free of quota). The closing line
is each bookmaker's last price before the start (`trueStartTime`, else `startTime`); margin removed per
bookmaker, then the mean. Only `pA` and the fixture id are stored, never the raw prices (the terms
forbid redistributing their data "as a standalone product": [terms](https://oddspapi.io/legal/terms),
read 2026-11-23). The tournament id in `config.json` (`marketOdds`) is found by the poller with the
round's odds ("Bookmaker odds", below), nobody sets it up: OddsPapi can re-list an event under a new id and leave the
old one empty, so it is looked up by date and teams at every reading. For PGL Singapore the old id 51216 holds only 8 cancelled round 1 fixtures, while
400014 holds all 74 (Stage 1 to Stage 3) with Pinnacle's price history (found 2026-12-02, after
another site's data showed the fixture ids). From then on the poller fills every match; Stage 1 to
Stage 3 round 1 were filled once with `scripts/backfill-market-odds.ts` (results that had an
OddsPortal benchmark kept it).

**By hand (fallback; Browser pane only):** only for a match OddsPapi has no closing line for.

Before a round, or after a match from OddsPortal's final listed odds (its last prices before the
start), read every bookmaker listed on each match's OddsPortal page. Per bookmaker,
`p = (1/oddsA) / (1/oddsA + 1/oddsB)` removes its margin; `pA` is the mean over bookmakers. The
source names the bookmaker count, the match URL and which of the two it was; `observedAt` is the
time of reading. Never in-play odds.

### Bookmaker odds (bookmaker-odds.json)

The Market odds page compares the model with one bookmaker's odds from before each round.

**Automatic (from PGL Bucharest 2027):** the poller reads Pinnacle's match-winner odds from OddsPapi
(`scripts/lib/collect-prematch.ts`, rules in `scripts/lib/prematch-odds.ts`):

| Reading | When | What it logs |
| --- | --- | --- |
| First | At the check that saves the round's prediction (its draw is known), or the next one | Every match with a price; the round's bet slips are built |
| Refresh | An hour before the round's first kickoff, or at the next check | New odds for matches not in a slip yet; a second batch of slips if that makes new picks |
| Retry | 00, 04, 08, 12, 16 and 20 UTC, only while a match has no price | Those matches only |

- A match Pinnacle has not priced by its last reading before the start takes the next bookmaker that
  has one (Unibet, then 1xBet; on 2026-12-23 Unibet had two matches Pinnacle lacked). The
  entry's source names the bookmaker. Still none: the status message says "no odds yet" at every
  check, the page shows "odds not read yet", and the closing line fills in after the match.
- Never in-play: nothing is read within 5 minutes of the kickoff on Liquipedia or OddsPapi, or once
  OddsPapi says the match is live. If Liquipedia later corrects a start to before the reading, the
  price is removed (unless it is in a slip already).
- Kickoffs come from the Liquipedia page read in the same check, and are followed when they move.
- A pick already in a slip keeps the odds it was slipped at, as with odds logged by hand. A round with any odds logged by
  hand is left alone, so one round never mixes the two.

**Requests** (free plan: 250 a month, back to 0 on the 1st, UTC; failed calls count too). A reading
takes 2: the coming fixtures (they carry the team names and the tournament id) and Pinnacle's odds
for the whole tournament; at most 4 with both other bookmakers.

| Per event of 8 rounds (PGL Bucharest) | Usual | Worst case |
| --- | --- | --- |
| Odds before the rounds | 32 (2 readings a round) | about 210, if OddsPapi lists the matches but nothing is ever priced |
| Closing lines (1 every 2 hours while a new result has none) | 30 to 50 | about 110 |

The account says how many are left (free to ask), and both steps ask first: closing lines stop at 60
left, so the odds before a round still have their share, and those stop at 10. So the 250 are never
passed. Closing lines missed that way: `scripts/backfill-market-odds.ts` (1 request).

`pA = (1/oddsA) / (1/oddsA + 1/oddsB)` is committed, never the decimal odds.

**Payouts of the slips.** The decimal odds go to `data/events/<id>/local/market-odds.json`, which is
git-ignored. In the cloud that file lives only until the run ends: long enough for the slips' value check, which
uses the real odds as it always did. A pick whose real odds are gone (a later check on another machine)
goes into a slip only after the next reading. Afterwards the site counts payouts at the margin-free
odds and says real payouts are lower, as the built site always has. How much lower: by the
bookmaker's margin on every pick. CSGOEmpire's was 4.1% at the Major (75 matches), Pinnacle's 6.7% and 8.4% on two
matches of a small cup (2026-12-23; not known yet for a big event). On a slip of four that is 15% to 28% less.

**Same record as CSGOEmpire's?** PGL Singapore's rounds were read from CSGOEmpire, whose margin is
another. With the margin removed the two kinds agree: over the 80 Major matches that have both, CSGOEmpire's
chance before the round and OddsPapi's closing line are 2.4 points apart on average (half of them within 2.1), with
no lean to favourites or underdogs (-0.2 points). A round, and each event so far, comes from one kind of source; only the
"All events" line adds them up, always at margin-free odds.

**By hand (fallback):** CSGOEmpire's odds, read in Claude in Chrome (the built-in Browser pane cannot
open the site) and logged with `scripts/log-odds.ts` (`log-odds` skill), or from a screenshot or
numbers the user sends (`--date`). Only the odds come from CSGOEmpire: each match's kickoff comes from the
Liquipedia stage page (API). There the decimal odds stay on this Mac for real payouts: only the dev server serves
them, through `virtual:local-market-odds` in `vite.config.ts`, and `npm run build` gets none. They are never committed or
published, because the [terms](https://csgoempire.com/tos) forbid publishing or redistributing the
site's content (read 2026-11-24).

The site never names the bookmaker: it labels prices as "pre-match", "closing" or "closing avg", and the
build (`vite.config.ts`) bundles each entry's source as a generic name with no URL.

CSGOEmpire is not automated: its odds come from the site's sportsbook provider (Betby, `sptpub.com`) through an
undocumented API, the site runs bot detection (SEON), and the terms forbid "bots, scripts or automated
systems" and reverse engineering (checked 2026-11-24). So no poller, scheduled task or cloud routine
reads it.

## Liquipedia API rules (automation)

- Endpoint: `https://liquipedia.net/counterstrike/api.php`. No automated access to rendered HTML pages.
- On a 429 or 503: one retry after `Retry-After` (10-90 s), then give up until the next check.
- At most 1 request every 2 seconds; `action=parse` at most 1 every 30 seconds (we use
  `action=query&prop=revisions` instead, so parse is not needed). One exception, never automated:
  `research/short-names.ts` makes a single `action=expandtemplates` call for all teams' `TeamShort`
  templates (Liquipedia keeps team short names in an extension that `query` cannot read).
  `research/team-logos.ts` does the same for logo file names, then one `prop=imageinfo` query per
  50 files (Liquipedia scales each logo to 240x160 px) and one download per new or changed logo, at
  the same pace. Logos are kept in `site/public/logos/`, never fetched by the site.
- User-Agent: `cs2-major-prediction-lab/<version> (<contact>)`, contact from `LIQUIPEDIA_CONTACT` in `.env`.
- gzip enabled (`Accept-Encoding: gzip`). Responses cached in `.cache/liquipedia/` keyed by title and revid;
  the poller skips the content fetch when the revid is unchanged.
- Content is CC-BY-SA 3.0: keep the source on every record; credit Liquipedia on the public site.
  Team logos are not: they are the teams' trademarks, shown only next to the team's name (README).
- LPDB API (structured data): not used (decided 2026-12-14). Access is by approved request
  (liquipedia.net/api-terms-of-use); what the user saw offered on liquipedia.net/api was an
  Enterprise plan at custom pricing, against our free-services rule. The backtests it was meant
  for use free data instead (`docs/roadmap.md`, "Backtests on past Majors").

## Rules

- If a source is unreachable, say so and use the next one. Never invent stats.
- Always verify current facts. Never rely on memory for rosters or results.
- Market odds are a benchmark only, never a model input.

## How map stats were collected (2026-11-21)
In the user's Chrome (Claude in Chrome), the HLTV team map-stats pages with `rankingFilter=Top50` and a
3-month window were read for each team (one request every 1.5 s), reduced to map W-L counts and imported
with `scripts/research/import-map-stats.ts`. Only the derived counts are stored, each with its URL.

## How match histories were collected (2026-11-29)
For model v0.3 and backtests: every map each of the 24 teams that could still play Stage 3 played
from 2026-08-21 to 2026-11-21 (the map stats window, ending before Stage 1), from HLTV's team
matches page (`hltv.org/stats/teams/matches/<id>/<slug>?startDate=…&endDate=…`), read in the user's
Chrome (Claude in Chrome): once as is and once with `&matchType=Lan` to mark LAN maps, two page
loads per team, one at a time. A small script kept only date, event, opponent, map and score; the
copy was checked against the page by line count and checksum per team. All opponents, not only the
top 50, so opponent strength can be weighted instead of filtered. Each opponent's rank and points
come from Valve's VRS global standings of 2026-11-02 (the same standings as the form tables), matched
by name; 15 small opponents are not in it. Imported with
`scripts/research/import-match-history.ts`. No vetoes or half scores (v0.3 reads neither).

## How pick and ban shares were collected (2026-11-26)
The same HLTV team map-stats pages and window as the map stats (Top50, 2026-08-21 to 2026-11-21)
show "Pick %" and "Ban %" under each map. In the user's Chrome (Claude in Chrome), one page per team
(31 teams; FlyQuest has none) was read with a small script that returns only those numbers, one
request every 1.5 s or slower, and imported with `scripts/research/import-veto-stats.ts`. Every
team's map records matched its map stats file exactly. The window ends before Stage 1, so a Stage 1
replay does not see Stage 1's own vetoes. HLTV lists only maps a team played; a map it never played
has no shares (most likely a permanent ban).
