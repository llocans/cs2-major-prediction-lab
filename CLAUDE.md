# CS2 Major Prediction Lab

Research CS2 teams, keep sourced notes, simulate tournaments, show results in a minimal static web UI.
Current event: **PGL Major Singapore 2026** (`data/events/pgl-major-singapore-2026/`). Built to work for
future events too: formats live in config, never in code.

## Repo map

| Path                 | What                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `docs/core/`         | Protected principles: engineering, design, data, model-principles. Edit only on a `core/*` branch |
| `docs/rules.md`      | Tournament rules with sources (Valve rulebook + PGL changes)                                      |
| `docs/model.md`      | Current model spec (formulas, parameters)                                                         |
| `docs/sources.md`    | Sources and access rules (Liquipedia API limits, HLTV interactive only)                           |
| `docs/event-blueprint.md` | How every event is run: calendar, lineup table, missing information, start check, routine prompts |
| `docs/automation.md` | launchd jobs, scheduled tasks, hooks                                                              |
| `docs/scripts.md`    | Every script: arguments, what it reads and writes                                                 |
| `docs/changelog.md`  | One line per automatic change                                                                     |
| `docs/roadmap.md`    | What is open, and ideas for later; finished work in `docs/roadmap-archive.md`                     |
| `docs/visual-upgrade-plan.md` | Build plan for the A2 multi-event site: look, pages, routes, phases; how it was built and decided |
| `docs/art.md`        | Event art: local image generation (mflux on the Mac), model, licences, command, rules             |
| `data/schemas/`      | Zod schemas; `index.ts` maps file paths to schemas                                                |
| `data/teams/`        | `registry.json` (IDs, aliases, dated rosters) + `<team-id>.md` research notes                     |
| `data/model/`        | `params.json` (latest weights), `archive/` (older versions in use), `modifiers.json` (judgment)   |
| `data/ratings/`      | `current.json` + `history/` (default rating set); `sets/<set>/` for versions that rate differently |
| `data/drafts/<id>/`  | The next event's config, teams and form while it is prepared; not shown on the site (`event-check.ts`, `start-event.ts`)               |
| `data/events/<id>/`  | config (or `announced.json` before the field is known), teams, results (real only), draw, benchmarks, slips, gap parts + snapshots (never edited), accuracy, status |
| `engine/`            | Pure TS: Swiss pairing, playoffs, veto, ratings, simulation, scoring. No I/O                      |
| `scripts/`           | I/O: validate, fetch, log results, snapshot, simulate                                             |
| `site/`              | React + Vite + Tailwind v4 static site                                                            |

## Commands

- `npm run check`: typecheck + lint + tests (run before committing code)
- `npm run validate`: validate all data files
- `npm run coverage`: the tests with a line and branch coverage report (`coverage/`, git-ignored)
- `npm run ui-audit`: build the site and measure every page in Chromium (1440, 1024 and 375 px,
  light + dark): console errors, page scroll, cut-off text, overlaps, tables wider than their box,
  contrast, empty gaps between neighbours, lines over 85 characters, then the preview-state pages
  (an event live, a backtest). Report and screenshots (gaps boxed in red) in `.ui-audit/`.
  First time: `npx playwright install chromium`
- `npm run dev` / `npm run build`: site. A branch to show the user before merging: check it out as
  a worktree at `../cs2-preview`; the `branch-preview` launch config serves it on port 5174
  (next free port when taken)
- States today's data cannot show (a live event, an announced event, a backtest):
  `npx vite --mode states` (launch config `site-states`, port 5175; `site/src/lib/preview.ts`)
  Its `#/lab` page (also in `npm run dev`, never in a build) shows variants to pick from (`ui-review` skill, "Variants")
- Scripts run as `node scripts/<name>.ts` (Node runs TypeScript natively; use `.ts` import extensions).
  Each one, its arguments and what it writes: `docs/scripts.md` (read it before running one).

## Golden rules

1. Engine stays pure: no files, network or UI. Side effects only in `scripts/` and `site/`.
2. Strict TypeScript, no `any`. Validate data at boundaries with Zod (`scripts/lib/files.ts`).
3. Never invent stats. Every fact and derived number carries a source and a date. Verify current facts;
   never rely on memory for rosters or results.
4. `results.json` holds real results only. Snapshots are never edited. UI overrides never write files.
   Guarded outside Claude too: `check-history.ts` in CI, the poller and `npm run validate`.
5. Judgment enters the model only through `data/model/modifiers.json` (capped, sourced, expiring). Lineup
   changes get theirs by script from one fixed table (`docs/event-blueprint.md`); never ask the user for sizes.
6. HLTV, bo3.gg and CSGOEmpire: interactive only, never in scheduled runs (CSGOEmpire's terms forbid
   bots; read it in Claude in Chrome, read-only). Liquipedia: MediaWiki API
   only, 1 request / 2 s, cached, User-Agent from `.env`.
7. Data scripts commit to main after checks. Code, docs and `params.json` changes go via a branch + PR.
   A known-good state is tagged before each stage: the poller tags the commit that seeds a stage
   (`stage3-start`, `playoffs-start`; later events `<event-id>/stage1-start`; `scripts/lib/stage-tags.ts`)
   and retries a failed tag.
8. Conventional commits, small and focused. Log automatic changes in `docs/changelog.md`.
9. Chat replies stay short; results belong in the UI.
10. `README.md` is the public front page. Update it in the same PR when commands, layout, requirements,
    automation, licences or what it says the project does change (e.g. site hosted, backtests done).
    Keep it short, with screenshots (`scripts/readme-screenshots.ts`); limitations live in
    `docs/roadmap.md`. Never put live numbers, odds or stage status in it; link to `status.md` and `docs/`.
11. `docs/roadmap.md` is the to-do list. When work finishes, move it to Done in `docs/roadmap-archive.md`
    (newest first) in the same PR; when an open problem or idea comes up, add it to the roadmap, not
    only in chat or memory.
12. Docs follow the code. A PR that changes behaviour, commands, files or automation also updates
    everything that describes it: README, this file, `docs/`, skills, agents and the routine prompts
    listed in `docs/automation.md`. `npm run check` fails when a doc names a path that no longer
    exists. The weekly `cleanup` routine checks the rest and writes `data/checkup.md`; the session
    start prints its open findings: raise them and fix them through a PR.
13. One folder, one chat. Parallel chats each work in their own git worktree (in the desktop app,
    start the session with a worktree; by hand, `git worktree add <dir> -b <branch> origin/main`).
    Never switch branches, stash, reset or commit in a folder another chat is using, and commit only
    your own files by path (never `git add -A`). The session start warns when the folder already has
    uncommitted changes.
    The chat that started a session archives it and removes its worktree and branch on its own once
    the checks in the `coordinator` skill ("Closing a finished session") hold; it never asks the user.
14. UI changes are checked by measurement, never only by eye. Every change to `site/` passes
    `npm run ui-audit` (free; the Stop hook runs it when site code changed, CI on every PR). It fails
    on empty gaps: parts of one section sit together, never at the two ends of a wide box, and no
    card is much taller than what it holds
    (`docs/core/design.md`, "Space"); fix by grouping, capping or centring, never by an exception
    the user has not agreed to (`data-spread`). It also fails on a wrong background level: page, then
    panel, then box, each lighter (`docs/core/design.md`, "Background levels"). Layout changes, new components and new pages also
    get the `ui-reviewer` agent once (fresh eyes, about 100k tokens) and `design:design-critique`
    on full-page screenshots, scoped to the changed pages; wording, colours and small fixes do not.
    The `ui-review` skill picks the tier.

## Skills (`.claude/skills/`)

| Skill           | When                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------- |
| `log-result`    | Record a real result, update ratings, re-simulate, snapshot (manual fallback to the poller) |
| `log-odds`      | Read a round's odds (CSGOEmpire, Chrome), log them with Liquipedia kickoffs, build slips    |
| `research-team` | Research one team (or a stage) and update its data, notes and modifiers                     |
| `simulate`      | Re-run the simulation and report the odds (read-only)                                       |
| `review-stage`  | Score a finished stage, write lessons, propose capped changes via PR                        |
| `cleanup`       | Remove expired modifiers, mark stale facts, check sources                                   |
| `ui-review`     | After a UI change: audit always; `ui-reviewer` agent only for layout/new components        |
| `new-event`     | Set up the next event: config and teams from sources, research, ratings, poller, snapshot  |
| `coordinator`   | Main chat only: state file, clearing itself at 40% context, session briefs, plan reviews    |

## Subagents (`.claude/agents/`)

`team-researcher` (Sonnet, medium; max 4 in parallel) · `reviewer` (Sonnet, high; read-only) ·
`ui-reviewer` (Sonnet, high; read-only, Browser pane) · `checker` (Haiku, low; read-only)

## Models

The user is on the Max plan. Sessions run on Opus, whatever the work (engine, scripts, UI, docs): high
effort for the engine, ratings, debugging and plans, medium for small or mechanical changes. The
named subagents and the skills that set a model keep it (Sonnet for research and reviews, Haiku for
the `checker`). Go above Opus high (xhigh, max, Fable) only when the user asks.
