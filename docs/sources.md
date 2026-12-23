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
| 9   | OddsPapi (oddspapi.io)                                               | Market odds, automatic (benchmark only)                 | REST API, free plan, key `ODDSPAPI_KEY`; poller only, at most every 2 h       |
| 10  | CSGOEmpire (csgoempire.com/match-betting)                            | One bookmaker's odds for the Market odds page           | **Interactive only**, Claude in Chrome, read-only, no sign-in needed. Never automated |

### Market odds (benchmarks.json)

**Automatic:** the poller, at most every two hours and only when a result from
the last two days has no benchmark, reads the event's settled fixtures from OddsPapi (1 request of the
free plan's monthly allowance) and each new match's historical odds (free of quota). The closing line
is each bookmaker's last price before the start (`trueStartTime`, else `startTime`); margin removed per
bookmaker, then the mean. Only `pA` and the fixture id are stored, never the raw prices (the terms
forbid redistributing their data "as a standalone product": [terms](https://oddspapi.io/legal/terms),
read 2026-11-23). Setup per event: `scripts/research/oddspapi-setup.ts`
prints the tournament id and market ids for `marketOdds` in `config.json`. Take the id from its
list of the next seven days' fixtures: OddsPapi can re-list an event under a new id and leave the
old one empty. For PGL Singapore the old id 51216 holds only 8 cancelled round 1 fixtures, while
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

The Market odds page compares the model with one bookmaker, CSGOEmpire. Before a round, its
match-winner odds are read in Claude in Chrome (the built-in Browser pane cannot open the site) and
logged with `scripts/log-odds.ts`, or from a screenshot or numbers the user sends (`--date`). Only
the odds come from CSGOEmpire: each match's kickoff comes from the Liquipedia stage page (API).
`pA = (1/oddsA) / (1/oddsA + 1/oddsB)` is committed. The decimal odds themselves go to
`data/events/<id>/local/market-odds.json`, which is git-ignored: they stay on this Mac (for real
payouts on bet slips: only the dev server serves them, through `virtual:local-market-odds` in
`vite.config.ts`, and `npm run build` gets none) and are never committed or published, because the
[terms](https://csgoempire.com/tos) forbid publishing or redistributing the site's content (read
2026-11-24). The site never names the bookmaker: it labels prices as "pre-match" or "closing avg", and the
build (`vite.config.ts`) bundles each entry's source as a generic name with no URL.

Not automated: the odds come from the site's sportsbook provider (Betby, `sptpub.com`) through an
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
