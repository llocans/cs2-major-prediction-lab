# CS2 Major Prediction Lab

**Live, self-scoring predictions for big Counter-Strike 2 events.**

- Every match is simulated map by map
- Whole tournaments are run thousands of times
- Every forecast is saved before the round starts
- Graded against what really happened, next to the betting market

[![check](https://github.com/llocans/cs2-major-prediction-lab/actions/workflows/check.yml/badge.svg)](https://github.com/llocans/cs2-major-prediction-lab/actions/workflows/check.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![React](https://img.shields.io/badge/React-19-61dafb)
![Node](https://img.shields.io/badge/Node-24-5fa04e)
[![License: MIT](https://img.shields.io/badge/code-MIT-blue)](LICENSE)

---

![Home page: the season's events, what is live, upcoming and finished](docs/images/home.png)

---

![Stage bracket with the model's win chance for every match and the real results](docs/images/stage.png)

<table>
  <tr>
    <td width="50%"><img src="docs/images/market-odds.png" alt="Model against the betting market, with value picks and their results"></td>
    <td width="50%"><img src="docs/images/track-record.png" alt="Track record: the model's score over every event, match by match"></td>
  </tr>
  <tr>
    <td align="center"><b>Market odds</b>: model vs bookmakers, value picks and their results</td>
    <td align="center"><b>Track record</b>: every saved forecast, scored after the match</td>
  </tr>
</table>

<br><br>
## What it does

- **Follows several events.** The home page shows what is live, upcoming and finished. An upcoming
  event gets a page with what has been announced: dates, format, invited teams.
- **Predicts an event match by match.** Stage and playoff brackets with win chances, next matches
  and title odds. Click a team in a match still to play and the odds re-run in your browser.
- **Runs itself during an event.** New results are picked up, ratings updated and the next
  forecast saved.
- **Keeps an honest record.** Each event has an Accuracy tab; Track record adds up every event and
  compares model versions.
- **Compares with the market.** Where the model's odds differ from the bookmakers', it marks value
  picks and scores them afterwards.
- **Rates the teams.** Teams shows each team's rank, recent form, maps, rating history and lineup.
- **Explains itself.** Methodology says how the numbers are made and where the data comes from.

The simulator covers Swiss stages and single-elimination playoffs (the Major format). Events with
other formats are listed, not yet predicted.

<br><br>
## How it works

```mermaid
flowchart LR
    A["Liquipedia API<br/>Valve standings"] -->|scripts| B[("data/<br/>JSON + Markdown<br/>in git")]
    B --> C["engine/<br/>pure TypeScript"]
    C -->|Monte Carlo| D["site/<br/>React, Web Worker"]
    E["GitHub Actions<br/>every 15 min in an event"] -->|new results| B
```

1. **Ratings.** Each team gets a Glicko-style rating and an uncertainty, starting from Valve's
   Regional Standings. Teams with little top-level history get a wider uncertainty.
2. **Map strengths.** Per-map strengths come from recent map results, weighted by age, opponent and
   LAN vs online, and shrunk toward the team average when the sample is small.
3. **Veto.** Each match follows the event's real pick/ban order: teams ban their weak maps and pick
   strong ones.
4. **Simulation.** The rest of the tournament is played thousands of times with Valve's Swiss pairing
   rules, then the playoff bracket.
5. **Updates and scoring.** Each real result updates the ratings; each finished round is scored.

Human judgment (a stand-in, a visa problem) can only enter through one file,
[`modifiers.json`](data/model/modifiers.json), where every entry is capped, sourced and expires.
Full spec: [`docs/model.md`](docs/model.md).

<br><br>
## Engineering highlights

- **Pure engine, side effects at the edges.** `engine/` has no file, network or UI access, so the same
  code runs in Node scripts, in tests and in the browser (in a Web Worker). Seeded randomness makes
  every simulation reproducible.
- **Git as the database.** All data is plain JSON and Markdown, validated with Zod schemas at every
  boundary. The commit history is the audit log; a guard in CI rejects any change that edits a saved
  forecast or removes a real result.
- **Formats in config, not code.** Stages, Bo1/Bo3 rules, map pool and veto order live in each
  event's `config.json`, each value with a source, so the next Major is a new folder, not new code.
  Whether an event is upcoming, live or finished follows from dates and results, never typed by hand.
- **Tested and measured.** Strict TypeScript (no `any`), Biome, and Vitest unit and end-to-end tests.
  Every UI change is measured in Chromium with Playwright at three widths in light and dark mode
  (contrast, overflow, cut-off text, overlaps) before it can merge, including states today's data
  cannot show, such as an event that is live.
- **No invented numbers.** Every fact and derived number carries a source and a date
  ([`docs/sources.md`](docs/sources.md)).
- **Built with AI agents, under rules.** Developed with Claude Code: project skills for recurring jobs
  (logging results, researching teams, reviewing a stage), read-only reviewer agents, and scheduled
  cloud routines for research and weekly checkups. The agents follow the same rules and pull requests
  as the code ([`CLAUDE.md`](CLAUDE.md), [`docs/automation.md`](docs/automation.md)).

<br><br>
## Tech stack

| Area       | Tools                                                                    |
| ---------- | ------------------------------------------------------------------------ |
| Language   | TypeScript (strict), run directly by Node 24, no build step for scripts  |
| Site       | React 19, Vite, Tailwind CSS v4, static build with hash routing          |
| Data       | JSON + Markdown in git, Zod schemas                                      |
| Quality    | Vitest, Biome, Playwright UI audit, GitHub Actions on every pull request |
| Automation | GitHub Actions poller and event check, Claude Code skills, agents and scheduled routines |
| Sources    | Liquipedia MediaWiki API, Valve Regional Standings and Major rulebook    |

<br><br>
## Run it locally

Needs Node.js 24 or later.

```bash
npm ci
npm run dev        # site at http://localhost:5173
```

Viewing the site and running simulations need no keys. Main commands:

| Command                                    | What it does                                                         |
| ------------------------------------------ | -------------------------------------------------------------------- |
| `npm run check`                            | Typecheck, lint and tests                                            |
| `npm run validate`                         | Validate every data file against its schema                          |
| `npm run build`                            | Build the static site into `dist/`                                   |
| `npm run ui-audit`                         | Measure every page in Chromium: errors, overflow, contrast, empty gaps (`npx playwright install chromium` once) |
| `npx vite --mode states`                   | See the states today's data cannot show (live, upcoming, backtest)   |
| `node scripts/simulate.ts <event> <stage>` | Print the current odds for a stage or the playoffs                   |
| `node scripts/readme-screenshots.ts`       | Refresh the screenshots above (`docs/images/`)                       |

Every script, its arguments and what it writes: [`docs/scripts.md`](docs/scripts.md). Scripts that call
Liquipedia need a contact address: copy `.env.example` to `.env` and fill in `LIQUIPEDIA_CONTACT`.
Market odds are optional and need a free OddsPapi key (`ODDSPAPI_KEY`).

<br><br>
## Repository layout

| Path                | Contents                                                                     |
| ------------------- | ---------------------------------------------------------------------------- |
| `engine/`           | Pure TypeScript: Swiss pairing, playoffs, veto, ratings, simulation, scoring |
| `scripts/`          | Everything with side effects: fetching, logging results, snapshots           |
| `site/`             | React static site                                                            |
| `data/events/<id>/` | Config, teams, results, saved forecasts, odds, accuracy, or what is announced |
| `data/teams/`       | Team registry (dated rosters) and one research note per team                 |
| `data/model/`       | Model parameters and judgment modifiers                                      |
| `docs/`             | Rules, model spec, sources, automation, roadmap                              |

Current status and odds: the `status.md` of each predicted event in [`data/events/`](data/events/),
regenerated after every result. A new event is set up by the `new-event` skill
([`.claude/skills/new-event/SKILL.md`](.claude/skills/new-event/SKILL.md)). What is planned next:
[`docs/roadmap.md`](docs/roadmap.md).

<br><br>
## Contributing

Conventional commits, small and focused. Code, docs and model changes go through a pull request with
`npm run check` passing, merged as one squashed commit; data updates from scripts go straight to `main`
after checks. Files in `docs/core/` change only on a `core/*` branch.

<br><br>
## Sources and licence

Match data from [Liquipedia](https://liquipedia.net/counterstrike/) (CC BY-SA 3.0, through its API
within the rate limits) and Valve's
[Regional Standings](https://github.com/ValveSoftware/counter-strike_regional_standings) and
[Major rulebook](https://github.com/ValveSoftware/counter-strike_rules_and_regs).

Code: [MIT](LICENSE). Data in `data/`: [CC BY-SA 4.0](data/LICENSE.md), as Liquipedia's share-alike
terms require. Team logos in `site/public/logos/` are their teams' trademarks, shown only to identify
the teams, and covered by neither licence. Background art is generated
locally ([`docs/art.md`](docs/art.md)). Fonts: Barlow Condensed and IBM Plex Sans (SIL OFL 1.1),
self-hosted from the `@fontsource` packages. Not affiliated with Valve, PGL, Liquipedia or any team.
Predictions are model output, not betting advice.
