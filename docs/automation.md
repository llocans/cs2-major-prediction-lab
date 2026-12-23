# Automation

Nothing that fetches or updates data needs the laptop: results run on GitHub Actions, Claude judgment
tasks run as Claude cloud scheduled tasks. The Mac is only for viewing the site and interactive HLTV
research.

## 1. Results poller: GitHub Actions (no Claude usage)

`.github/workflows/poll.yml` runs `scripts/poll-liquipedia.ts <event> --commit` every 15 minutes,
around the clock, while a stage is running (its dates ±1 day). A stage still unfinished after that
(a result missing: the poller was down, Liquipedia was late) stays in play for up to 7 days after its
end, so the result is still logged and the next stage seeded; the status message then says the stage
is polled after its dates (`LATE_DAYS` in `scripts/lib/pick-stage.ts`). Such a check is not idle, so
it also keeps the chain alive past the event window until the stage finishes or the 7 days are up.
No event id is written in the workflow: each run picks the event from the event configs' dates
(`node scripts/event-window.ts` without an id): the one whose window is open today, counting up to
`LATE_DAYS` after a stage's end so a late stage's successor runs still find their event (if several,
the one with a stage running today, then the one starting first). With none, the run ends at once,
without a successor.

GitHub drops many scheduled runs (on 2026-11-22 it started 1 of ~34), so the schedule is not the
clock. It only starts a chain:

- **Starters:** the schedule fires at :07, :27 and :47 every hour in November and December. A `gate` job
  checks for an active or queued poll run and, if there is one, ends in seconds. The cron's months
  must cover every event's window: a test (`scripts/lib/event-window.test.ts`) fails when an event
  config has dates in a month the cron skips, so a new event in another month adds its months there.
- **Chain:** one run (`.github/poll-loop.sh`) polls at :02, :17, :32 and :47 for up to 5.5 hours, then
  starts its successor with `workflow_dispatch` (`chain=true`, which skips the gate). Long runs cost
  nothing because the repository is public.
- **Event window:** idle checks (no stage running today) keep the chain alive from 3 days before any
  stage to 1 day after it (`scripts/event-window.ts`). For PGL Singapore that is Nov 21 - Dec 14
  without a break, so stage changes never wait for a starter. After the window the run ends without a
  successor, unless a stage is still unfinished and polled late (above, up to 7 days after its end).
  If a run dies, the next starter that fires restarts the chain.
- **Manual:** "Run workflow" starts a chain only if none is running. An optional event id and stage
  id apply to that run only; once a forced stage has nothing left to poll, the run switches to the
  stage by date, and successors never inherit either (they pick the event by date).

Each check inside a run:

- Reset to the latest main (picks up cloud Claude pushes and merged code; reinstalls if
  `package-lock.json` changed), read the current stage page from the Liquipedia API (Swiss: Matchlists;
  playoffs: the Bracket template, once Stage 3 has advanced its 8 teams), log new results,
  update every rating set the event uses, re-simulate, store the current round's draw once the page lists all of it
  (`draw.json`), save the next-round snapshot (the event's round 1 and every round from 2 on: once the full draw is listed, at the latest
  just before the round's first results; the event's round 1 not before 20:00 UTC the day before, after the last event check; when round 1 on the page pairs other teams than our seeds, the
  run is marked failed so GitHub emails the owner: fix the seeds in `teams.json`) and split it into its parts (`gap-parts.json`), move advancing teams on when a stage ends,
  validate everything (including the history guard: no snapshot edited or removed, no result
  removed), commit only `data/` and `docs/changelog.md` to main, push.
- Stage tags (golden rule 7), at the end of every check that got this far: any missing
  `<stage>-start` tag (`stage-3` → `stage3-start`, `playoffs` → `playoffs-start`) is set, annotated,
  on the commit on main that first added the stage's round 1 snapshot (the commit that seeded it) and
  pushed (`scripts/lib/stage-tags.ts`). Tags carry the event id in front (`<event-id>/stage1-start`)
  so two events never collide; PGL Singapore 2026 sets `stageTagPrefix: ""` in its config and keeps
  the plain names. A tag origin already has is never moved; `stage1-start` and `stage2-start` were
  set by hand as plain tags. A failed tag goes to the status message and marks
  the run failed (GitHub emails the owner); the next check tries again. Tags are not logged in
  `docs/changelog.md`: the tag itself is the record.
- Odds before each round (benchmark only): once the round's prediction is saved and again an hour
  before its first kickoff, Pinnacle's odds from OddsPapi go to `bookmaker-odds.json` and the
  round's bet slips are built. Times, fallbacks and the request budget: `docs/sources.md`,
  "Bookmaker odds". The first reading also finds the event's OddsPapi id and saves it in the event
  config. Needs the `ODDSPAPI_KEY` secret and a `marketRule` on the stage.
- Closing lines (benchmark only): on the first check of every even UTC hour, for results of the last
  two days that have none (OddsPapi, `docs/sources.md`). Needs `marketOdds` in the event config, which
  the step above writes.
- A missing price or a failure in either goes to the status message and never fails the check. Both
  run after the check's results are committed, in commits of their own.
- A failed check is recorded in the status and the chain carries on; the run is marked failed at the
  end, so GitHub emails the repo owner.
- Liquipedia throttling: its rate limit is per IP, and GitHub runners share IPs, so a runner can be
  throttled although we send one or two requests per check (seen on 2026-11-23: two 429s in a row on
  one runner while the same request from the Mac got 200). A 429 or 503 is retried once after the
  server's `Retry-After` (10-90 s); two throttled checks in a row end the run early and start its
  successor, which runs on a fresh runner (`THROTTLE_LIMIT` in `.github/poll-loop.sh`). Such a
  handover does not mark the run failed (no email every ~20 min); the status bar shows Problem.
- Pushes rebase onto newer commits (e.g. from a cloud Claude task) and retry up to 3 times; a rebase
  conflict is aborted and the run fails (GitHub emails the repo owner on failed runs).
- One run at a time (`concurrency: poll`); a late run waits.
- Secrets: `LIQUIPEDIA_CONTACT`, and `ODDSPAPI_KEY` for market odds (repository secrets, never in
  the repo).
- Status: each run force-pushes one file, `sync-status.json`, to the `poll-status` branch (checked at,
  outcome, revision, last change or error). Main gets no "still alive" commits.
- Cost: free (public repository). If the repository ever goes private again, the chain would use
  about 720 Actions minutes a day, far over GitHub Free's 2,000 a month: switch back to short runs.

### Local sync on the Mac (optional)

`node scripts/install-launchd.ts pull` installs a launchd job that every 10 minutes fast-forwards main
(only if the checkout is on main with no local changes) and mirrors `poll-status` into
`.cache/sync-status.json`. The status line on the Stage and Playoffs pages reads it:

| Word        | Meaning                                                                         |
| ----------- | ------------------------------------------------------------------------------- |
| **Waiting** | No stage running yet (checks start the day before), or late results still due   |
| **Live**    | A check reached this computer within 45 minutes; shows when, and the next check |
| **Problem** | The last check failed, or no update for 45+ minutes during a stage              |
| **Final**   | Every match of the stage is played                                              |

The local poller (`install-launchd.ts poll <event> [--commit]`) is a fallback only. Never run it with
`--commit` next to the cloud poller.

## 1b. Event check: GitHub Actions (no Claude usage)

`.github/workflows/event-check.yml` runs `scripts/event-check.ts --due --starter --commit` for the next
event, drafts included, as `docs/event-blueprint.md` ("Calendar") says: daily from 14 days before the start. GitHub starts only a few of its 72 runs a day, so it fires often and the calendar
decides; a run with nothing due ends in seconds. From 3 days before the start to the last day the poll chain
does the checks (06:00 and 18:00 UTC, before its poll), and a starter steps in only when it is 2 hours late.

It reads Liquipedia (event page and team pages) and Valve's newest list (`gh`, `GH_TOKEN`), and commits
`check.json`, lineup adjustments, changed rosters and, once Valve's list is out, a draft's seeds: data
only, after validation. A source that fails, or something to fix (other dates, teams or round 1 pairs),
fails the run, so GitHub emails the owner; a failed check is tried again after an hour. By hand: "Run
workflow", with an event id to check it now.

## 2. Claude judgment tasks: Claude cloud scheduled tasks

Run on Anthropic's machines from a fresh clone of the repo; they use subscription usage like any
session. Each prompt runs one skill and pushes data straight to main (the cloud default would be a
`claude/` branch, which the poller would never see).

| Task             | Skill                                                                   | When (UTC)                    | Model          |
| ---------------- | ----------------------------------------------------------------------- | ----------------------------- | -------------- |
| cleanup          | `cleanup` (data tidy, plus a docs checkup written to `data/checkup.md`) | Sundays 18:30                 | Sonnet, low    |

Per event, dated from its start (prompts and times: `docs/event-blueprint.md`, "Routine prompts"):
**event seeds** (the day after Valve's list), **event start** (daily from 7 days before until it is live),
**event news** (2 days and 1 day before, 17:00). For PGL Bucharest 2027, created 2026-12-23:
seeds 5 Jan 09:00 (`trig_01AwUApLymVZoEKYaqHzBjJp`), start daily 10-16 Jan 09:00
(`trig_01Dg3PWgwVARmykkj23vsTWz`), news 15 and 16 Jan 17:00 (`trig_01SMmRaFaouJYMRY85359D5c`); Sonnet, no
connectors. The last two would fire again a year later: their prompts stop outside their dates, and they
are disabled once the event is over.

Retired with PGL Singapore 2026; the next event gets new dates (`new-event` skill, step 4):

- **research refresh** (`research-team`, news only, daily 21:00, Nov 22 - Dec 12; Sonnet, medium):
  disabled 2026-12-14 (cloud trigger `trig_012SeLXjmgNkFbf4JdTa7yr9`).
- **stage reviews** (`review-stage`, 18:00 on Nov 27, Dec 1, Dec 6 and, for the playoffs and the whole
  event, Dec 14; Sonnet, high): one-time runs, all done and disabled; the last review is commit
  9565208.

All run in the evening UTC, after the day's matches, so their pushes rarely meet a poller commit. When
they do, the poller rebases and retries (above), and its next check starts from the newer main.
Each prompt keeps its guardrails (date window, "already done", stage complete).

## 3. Pull requests and main: GitHub Actions and repository settings

`.github/workflows/check.yml` runs `npm run check`, `npm run validate`, `npm run build` and the UI audit
(`npm run ui-audit`: every page in Chromium at 1440, 1024 and 375 px, light and dark, empty gaps
included, up to six pages at once; report and screenshots uploaded as the `ui-audit` artifact) on every pull request to main
(free: public repository). The poller's data commits go straight to main and
are validated by the poller itself.

`.github/workflows/guard.yml` checks the record honest scoring rests on, on every pull request to
main and every push to main (a person or a cloud task): no saved snapshot edited, renamed or deleted, no
result removed from `results.json` (`scripts/check-history.ts`, `scripts/lib/history-guard.ts`;
results may change in place, e.g. a decider map added). The poller's own pushes start no workflows
(GitHub's token), so the poller runs the same guard before each commit, and `npm run validate` runs
it on uncommitted data, before a session commits. On a pull request it fails before the merge; a
direct push to main is reported after it lands. On a push to main it also runs `npm run validate`
(every data file valid): the light check for data that a person or a cloud task pushes straight
to main. `slips.json` is not covered. A deliberate change to a saved snapshot (e.g. a schema
migration) is an exception the user approves: its pull request fails the guard, and is merged
knowingly.

Repository settings (set 2026-12-01 with the user's yes; change them only with the user):

- **Squash merges only.** Merge commits and rebase merges are off: each PR lands as one commit,
  titled with the PR title (a conventional commit) and carrying the branch's commit messages, so a
  revert is one step. Merge with `gh pr merge <n> --squash` once the checks are green (the "Check
  and merge" step); head branches are deleted on merge. **Stacked PRs** (B built on A's branch):
  after A is squashed, B's branch still holds A's original commits. Rebase B onto main before
  merging it: `git rebase --onto origin/main <A's last commit> B`, then push B with
  `--force-with-lease`.
- **PRs that change the poller** (`scripts/poll-liquipedia.ts`, `scripts/lib/`, `engine/`,
  `.github/`) merge while no match is live: `node --env-file-if-exists=.env scripts/merge-window.ts
  <event>` reads the running stage's Liquipedia page (one API request) and lists matches that are
  live or start within 20 minutes (one poller check), with kickoffs in UTC and Riga time; exit 0
  means safe. During a live match such a PR may still merge when it cannot change what a running
  check logs (no change to result parsing, ratings or snapshots; tested end to end; user
  2026-12-01): the poller picks up main at its next check.
- **Ruleset "main: no force push or deletion"**, with no one allowed to bypass it. Ordinary pushes
  (the poller's rebased pushes, cloud tasks, the owner) are not affected.
- **Security (on since 2026-12-22, with the user's yes).** Secret scanning, push protection and
  Dependabot alerts. A push that contains a known kind of key is refused.
- **No required checks yet.** A ruleset requiring `check` and `history` on pull requests also
  refuses every direct push without them, unless the pusher may bypass it. On a personal
  repository GitHub refuses GitHub Actions as a bypass actor (tested 2026-12-01: "must be part of
  the ruleset source or owner organization"), so the poller's pushes would be blocked. The owner
  (repository admin role, which also covers cloud tasks: they push as the owner), the Claude
  GitHub app and deploy keys are accepted. Planned after the event: the poller pushes with a deploy
  key of its own, then the ruleset requires both checks (`docs/roadmap.md`).

## 4. Hooks (`.claude/settings.json`)

Which folder they look at (`.claude/hooks/checkout.ts`; tests in `.claude/hooks/hooks.test.ts`):

- The edit hooks judge a file by the checkout it is in (its branch, its schemas), so files in another
  worktree, such as `../cs2-preview`, are covered. They see only the Edit and Write tools: a change
  made through Bash (`sed`, a script) passes. For snapshots and results the `guard` workflow catches
  that; for `docs/core/` nothing does.
- The Stop hooks and the session start look at the checkout the session's shell is in: normally its
  own worktree, for the main chat the main folder (so it should not end a turn inside another
  chat's worktree). (Until 2026-12-22 they looked at the main folder from every worktree, so
  they checked nothing there.) Code a session edits in yet another worktree is not checked when the
  turn ends: that folder may hold another chat's unfinished work. CI checks it on the pull request.
- The hook scripts themselves run from the main folder, so a change to one takes effect once it is
  merged and the main folder has pulled it.

| Hook                    | Script                                                                                                                                     | Status |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| PreToolUse Edit\|Write  | `guard-edits.ts`: deny docs/core edits on main and edits to saved snapshots, in every worktree of this repo                                                              | active |
| PostToolUse Edit\|Write | `validate-data.ts`: validate edited data files against the schemas of their own checkout                                                                        | active |
| Stop                    | `stop-check.ts`: `npm run check` only if code changed since the last pass; blocks on failure, reports after 3 attempts (built-in cap is 8); the Stop hooks keep one state file per session in the git-ignored .claude/state folder; this one deletes those older than a week | active |
| Stop                    | `ui-audit-check.ts`: when site code changed and the audit has not passed for that code, runs `npm run ui-audit` itself (under a minute, no agent tokens); silent on a pass, blocks with the failures, reports after 3 attempts; stopped after 300 s and then reported as a timeout, not as a UI failure; skipped without Chromium | active |
| SessionStart            | `session-start.ts`: print the newest `data/events/<id>/status.md`, open findings in `data/checkup.md`, and the git state (warns when the folder has uncommitted changes, and lists worktrees and branches whose work is merged: remote branch gone, `scripts/lib/merged-branches.ts`); then the main chat's coordinator state (`coordinator.md` in .claude/state, git-ignored), so it can clear itself and carry on (`coordinator` skill)                                   | active |

## Headless fallback

`claude -p` only if needed. Never `--bare` (it skips the subscription login). Use
`--permission-mode auto --permission-prompts none --allowedTools ...`. Project hooks run there too.
