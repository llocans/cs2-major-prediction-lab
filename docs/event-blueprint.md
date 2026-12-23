# Event blueprint

How every event is run. The same steps, dates and numbers for all of them; nobody is asked for sizes or
timing. An event only brings its own config: format, teams, stages, veto, map pool, Valve list, odds id.
A format the engine cannot play (groups, double elimination) is shown without predictions.

## Calendar

T is the first match day. Times are UTC. The dates come from the event's config
(`scripts/lib/event-calendar.ts`).

| When | What | By |
| --- | --- | --- |
| Announced | `announced.json`: shown as upcoming | session (`new-event` skill) |
| About T-30 | Draft in `data/drafts/<id>/`, rules read, rehearsal | session |
| T-14 to T-4, 06:00 | Daily check: lineups, dates, teams, round 1 | `event-check` workflow |
| Valve's list is out | Seeds and points from the list the organizer names (`seedingList` in the config), at the next check | `event-check` workflow |
| From T-7 | Start check, daily until it passes; then the event goes live by PR | routine "event start" |
| **T-3 to T-1**, 06:00 and 18:00 | The same check, twice a day | poll chain |
| **T-2 and T-1**, 17:00 | News search: stand-ins, visas, illness | routine "event news" |
| **T-1, 20:00** | First prediction saved, once round 1 is listed and matches our seeds | poll chain |
| Each round: its prediction saved, and 1 hour before its first kickoff | Bookmaker odds and bet slips (`docs/sources.md`, "Bookmaker odds") | poll chain |
| Match days, 06:00 and 18:00 | Lineup check; a change counts from the next saved round | poll chain |
| Stage end, event end | Score, lessons; routines retired | routine "stage reviews" |

A missed check runs at the next chance. If round 1 is never listed in time, its prediction is saved just
before the first results, as in every round.

## Lineup changes

The question is always the same: **how many of the five who earned the rating will not play?** It does not
matter whether a new player is named, or who they are.

| Change | Rating points | Measured (95% range) | Series |
| --- | --- | --- | --- |
| One player out or place open | 0 | -3 (-15 to +9) | 2,025 |
| Two out or open | -10 | -10 (-27 to +11) | 892 |
| Three or more | -25 | -25 (-64 to +21), unclear | 207 |
| A named stand-in plays | -25, whatever else changed | -26 (-50 to -3) | 378 |

- **Where the numbers come from.** Valve's ranking files name the five of every match: 21,989 series from
  Feb 2024 to 7 Dec 2026. The table counts a team's first 10 series after a change, set against all 8,416
  series between settled teams (`scripts/research/lineup-effect.ts`, 2026-12-23). The middle value counts, rounded to 5. Only the
  stand-in is clearly below zero. Series points are turned into map points by 0.67
  (`docs/model.md`, "Prior"). 25 points are about 3.5 percentage points on one map between equal teams.
- **What they do not say.** A stand-in is known afterwards there (the old five came back within 60 days). The
  files name no roles, so an in-game leader counts like anyone else. They hold series, not maps.
- **The rated five:** the team's last lineup in Valve's newest list up to the end of the event its rating
  is carried from (for a team new to us: up to the day before this one), and any five that played at least
  3 of its last 10 matches. So a regular who is back is no change.
- **Today's lineup:** the event page. Where it names nobody, the team page. A player who left but still
  plays the event counts as playing.
- **How it is stored:** one entry per team in `data/model/modifiers.json` (`lineup-<event>-<team>-<date>`),
  with its source, until the event ends. The check adds, replaces and ends these itself. Do not edit them.
- During the event an entry ends rather than disappears: results so far were judged with it.
- A team still playing another event: this event's entry counts from the day after that one ends.

## Missing or conflicting information

| Case | What happens |
| --- | --- |
| A source does not answer | The last known state stays, with its own date. Tried again every hour; GitHub mails the owner |
| Lineup unknown | No adjustment, and the event does not start |
| Event page and team page differ | The event page counts |
| News that Liquipedia does not have yet | The news routine logs it with the same table (below); the page takes over once it shows as much |
| Other dates, teams or round 1 pairs than ours | Reported as something to fix; nothing is changed by itself |
| A team is replaced | A session adds it: it starts from its ranking points, with the wide uncertainty of every new team |
| Team with little data | Ranking points, wide uncertainty, "low confidence" (`docs/model.md`) |
| No bookmaker odds for a match | Asked again every 4 hours, then another bookmaker; the status says which are missing. The closing line fills in afterwards |
| Forfeit | Counts for the standings, moves no rating |
| Games between events | Not counted yet (roadmap, "Model"). Teams keep the rating of the last event we followed |

## Start check

`node scripts/start-event.ts <id>` decides by itself. The event goes live when all of this holds:

- 7 days or fewer to the first match
- seeds from the real list
- the last check is under 48 hours old, read every source and found nothing to fix
- every team's lineup is known (open places are fine: the table covers them)
- the rehearsal passes: ratings for every team, all data valid, the whole format played on a copy

Otherwise it stays "upcoming", prints why, and the routine tries again the next day. It goes live by PR:
nothing unattended rewrites the model settings on main.

After the start, ratings are rebuilt (`build-ratings.ts <id> --force`) only while no prediction is saved.

## Routine prompts

Claude cloud tasks, created per event with these dates (`docs/automation.md`, section 2). Replace `<id>`.

Each prompt also needs what the cloud lacks (tested 2026-12-23):

- It has Node 22, the project needs 24, and one test fails on 22. Run every script as
  `npx -y -p node@24 -c '<command>'`.
- `gh pr` does not work there, GitHub's REST API does: `gh api repos/llocans/cs2-major-prediction-lab/pulls`.
- Valve's repository cannot be read there. The seeds come from the `event-check` workflow; the task only
  confirms them.

**Event seeds** (the day after the list's date, 09:00):

> Read docs/event-blueprint.md. In data/drafts/<id>/, look at check.json and teams.json: the event check
> should have seeded the event from Valve's list. If teams.json still says PLACEHOLDER, run
> `node scripts/seed-event.ts <id> <YYYY_MM_DD>`; if the list is not out, say so and stop. Then run
> `node scripts/rehearse-event.ts <id>`. Search the web for matches its teams played since the last event we
> followed (qualifiers too) and list them with sources; they do not change ratings yet. Change no numbers.
> Commit data only, after `npm run validate`. Report the odds, every problem in check.json and that list.

**Event start** (daily from T-7 to T-1, 09:00):

> Read docs/event-blueprint.md, "Start check". Run `node scripts/start-event.ts <id>`. If it says the event
> is set up already, stop. If it stays upcoming, report the reasons it prints and stop: change nothing to
> make it pass. If it started, update the "Current event" line in CLAUDE.md and docs/roadmap.md, run
> `npm run check` and `npm run validate`, open a PR "feat: start <name>", and squash-merge it when its checks
> are green. Report the odds.

**Event news** (T-2 and T-1, 17:00):

> Read docs/event-blueprint.md, "Lineup changes", and the event's check.json (data/events/<id>/). Search the
> news of the last 7 days for each team: stand-ins, benchings, illness, visas. Only what two independent
> sources say, and only who plays: form and opinions change nothing. If check.json already shows it, do
> nothing. Otherwise add one entry to data/model/modifiers.json, in place of the team's
> `lineup-<id>-<team>-` entry if there is one: id `lineup-news-<id>-<team>-<today>`, the
> points from the table for the team's whole change, a reason like "x is out, y stands in", the source,
> createdAt today, expires on the first match day (by then the event page shows who plays). Remove a `lineup-news-<id>-` entry that turned out
> wrong. Never touch other entries. `npm run validate`, commit "data: event news <id>", push to main before
> 18:00 UTC. Report what changed, or that nothing did.
