---
name: log-odds
description: Read one bookmaker's match-winner odds for the next round of the current CS2 event (CSGOEmpire, in Claude in Chrome, read-only) and log them for the Market odds page. Use when the user asks to save, fetch or log the market or betting odds for a round.
model: sonnet
effort: medium
allowed-tools: Bash(node --env-file-if-exists=.env scripts/log-odds.ts:*), Bash(npm run validate), Bash(git add:*), Bash(git commit:*), Read
---

# log-odds

**A fallback since PGL Bucharest 2027.** The poller reads each round's odds by itself
(`docs/sources.md`, "Bookmaker odds"). Use this only when the user asks for it, or for a round the
poller could not read (its entries say "OddsPapi" in `bookmaker-odds.json`). Any match logged by hand
makes the poller leave that whole round alone, and a match already in a slip cannot be logged again, so
never log single matches into a round the poller has read.

Logs margin-free match-winner probabilities to `data/events/<id>/bookmaker-odds.json`, shown on the
site's Market odds page (`#/e/<event>/market/<stage>`), and the decimal odds to the git-ignored
`data/events/<id>/local/market-odds.json` (real payouts for bet slips, never committed). A benchmark
only: the model never reads them.

## Steps

1. Find the current event, stage and next round in `data/events/*/status.md`.
2. Open `https://csgoempire.com/match-betting` in Claude in Chrome (a new tab; no sign-in needed)
   and read the "Winner" odds of every match of that round from the Counter-Strike section. Read
   nothing else from it: kickoff times come from Liquipedia (step 4). The odds sit in an embedded
   widget, so read them from a screenshot. Read only: never click a price, the
   betslip or anything that places a bet. Close the tab when done.
3. Check every pair against the round's snapshot (`snapshots/<stage>-r<n>.json`); a pair that is not
   in it is a different round, so leave it out.
4. Log the round in one call, team IDs from `teams.json` (GOSH is `bc-game`):
   `node --env-file-if-exists=.env scripts/log-odds.ts <event> <stage> <round> <teamA> <oddsA> <teamB> <oddsB> ... --source "CSGOEmpire match-winner odds, margin removed|https://csgoempire.com/match-betting"`
   The script reads each pair's kickoff from the stage's Liquipedia page (`liquipediaPage` in the
   event config; one API request). A pair the page lists no time for is logged without a kickoff
   and stays out of bet slips; once Liquipedia lists it, refresh with
   `node --env-file-if-exists=.env scripts/log-odds.ts <event> <stage> <round> --kickoffs` (also when
   the schedule moves). Read only matches that have not started. For odds the user sent earlier
   (screenshot or typed), add `--date <YYYY-MM-DD>` of that day.
   The script then builds the round's bet slips for this reading (`scripts/lib/round-slips.ts`, when the
   stage's `marketRule` has `slips`): one frozen batch in `slips.json` from the value picks not in a
   slip yet. A later reading of the same round pools every pick not in a slip yet again, including
   ones left out before (no value, over the limit). A pair already in a slip cannot be re-logged.
5. Run `npm run validate`, then commit data straight to main:
   `git add data/events/<id>/bookmaker-odds.json`, plus `data/events/<id>/slips.json` and
   `data/events/<id>/gap-parts.json` if they changed (the script splits any new prediction into its
   parts before building slips), and
   `git commit -m "data: <stage> round <n> bookmaker odds"`.
6. Reply in two or three lines (the round's value picks and slips) and point to `#/e/<event>/market/<stage>`.

## Two rounds on one day

Day 1 of a Swiss stage can hold two rounds (Stage 1 and Stage 2 at PGL Singapore; see `rounds` in
the event config). The second round's pairs exist only once the first round's last match ends:
early results fix none of them (checked 2026-11-28). Read the first round the evening before as
usual. For the second round, the user says in chat when the last first-round match ends; read its
odds right away. The draw and the round's snapshot reach main within minutes; check the pairs
against them as usual (step 3). On 2026-11-28 the first second-round kickoff was about 1.5 hours
after round 1 ended, so all 8 matches were read in time.

## Rules

- Never automate this: CSGOEmpire's terms forbid bots and scripts, so no scheduled task, cloud
  routine or script reads the site (`docs/sources.md`).
- Claude may start this skill itself, but only in a live chat where the user asked for the odds or
  agreed to a round's reading (user, 2026-11-26: the page is free and needs no account). Never from
  a routine, a scheduled task or another session's message.
- Commit only `bookmaker-odds.json` (margin-free percentages) and `slips.json` (picks and chances,
  no odds). The decimal odds stay in the
  git-ignored `local/` file; never copy them into a committed file, a commit message or the site.
- The site never names the bookmaker (labels say "pre-match"); keep it that way.
- Pre-match odds only, never live or in-play prices.
- CSGOEmpire is used for odds and bet slips only. Never take match times or any other fact from
  it (user, 2026-12-01: a kickoff copied from it was wrong).
