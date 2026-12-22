---
name: log-result
description: Record a real CS2 match result for the current event, update ratings, re-simulate and save the next-round snapshot. Manual fallback when the Liquipedia poller is not running. Run only when the user asks to log or record a result.
model: sonnet
effort: medium
allowed-tools: Bash(node scripts/log-result.ts:*), Bash(node scripts/poll-liquipedia.ts:*), Bash(npm run validate), Bash(git add:*), Bash(git commit:*), Read
---

# log-result

Records finished matches through the one pipeline in `scripts/lib/log-results.ts`
(validate → results.json → ratings → re-simulate → snapshot at round boundaries → status.md → changelog).

## Steps

1. Find the current event and stage in `data/events/*/status.md` (or ask).
2. Prefer the poller, it reads Liquipedia and logs everything new in one go:
   `node --env-file-if-exists=.env scripts/poll-liquipedia.ts <event-id> <stage-id>`
   If it fails because `LIQUIPEDIA_CONTACT` is missing, tell the user to add it to `.env`.
3. If Liquipedia is behind or unreachable, log by hand from a source the user named or HLTV
   (Browser pane), one match per call, scores from teamA's side, maps in play order:
   `node scripts/log-result.ts <event> <stage> <round> <teamA> <teamB> <map:a-b>... --source "<name>|<url>"`
   A map given away is `<map>:W-FF` (or `FF-W`) next to the played ones; a whole match given away or
   awarded takes `--forfeit <winning team>` and only the maps really finished, if any.
   Team IDs come from `data/events/<id>/teams.json`; map IDs from `config.json` (e.g. `dust2`).
4. Run `npm run validate`.
5. Commit data straight to main: `git add data docs/changelog.md` and
   `git commit -m "data: <stage> round <n> results"`.
6. Reply in one or two lines: what was logged and whether a snapshot was saved.
   Logged by hand, a round 2+ snapshot reports `waiting` (no draw stored from the page). Either run
   `node scripts/snapshot.ts <event> <stage> --engine-draw` before the round starts (engine's
   pairing), or it is saved when that round's first result is logged, from the state before it, and
   marked `lateSave` (`docs/rules.md`).

## Rules

- Real results only. Never guess a score; if a source is unclear, stop and say so.
- Never edit `results.json` or snapshots by hand.
