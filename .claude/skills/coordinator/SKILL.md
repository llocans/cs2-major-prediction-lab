---
name: coordinator
description: The main chat's routine as coordinator of the sessions it starts. Keeps .claude/state/coordinator.md current, checks its own context at the end of each turn and clears itself (state saved first) before it can compact. Use in the main chat in the main folder; after a clear, the session start prints the state and this skill says how to carry on.
---

# coordinator

The user runs one main chat in the main folder. It starts sessions for every piece of work (each in
its own worktree), relays answers, checks their PRs and archives them. Compaction loses detail, so
the main chat never lets it happen: it keeps its state in a file and clears itself early.

## The state file

`coordinator.md` in .claude/state (git-ignored, this Mac only). The session start prints it after a
clear, a compaction or a restart. Keep it under 8000 characters. Rewrite it whole whenever
something it records changes: a session started, reported, merged or archived, a user answer, a
new decision. Sections, in this order:

- **Updated**: date and Riga time.
- **Standing instructions**: what the user told this chat that still holds (their words, short):
  e.g. "new work in new sessions", "keep merging", overnight terms.
- **Sessions**: one line each: name, `local_…` id, task, branch, PR, state (running, waiting on
  the user, done and unarchived).
- **Waiting on the user**: each open question, worded as it was asked, and where it was asked
  (here or in a session).
- **Next**: the order of work, the next step first. Open items only: when one finishes, move it to
  Recently done in the same rewrite (never leave a "Done:" line here).
- **Recently done**: the last few merges (PR numbers), so the next clear does not redo them.
- **Notes**: anything else the next turn needs (ports, branches, things not to touch).

No live odds or results: `status.md` has those. No personal details.

## When to clear

At the end of every turn, call `get_usage` (session "self"). When context is 40% or more, first look
at whether something waits for the user's answer: a question, options to pick from, or a plan or
proposal they have not answered. A clear would wipe it before they have read it. So then:

- Rewrite the state file (the open question and what it is about under **Waiting on the user**), end
  the answer with "Context at N%: state saved; I clear this chat once you have answered.", and do
  not clear.
- Clear at the end of the turn that handled the answer. Finished reports with nothing to decide do
  not hold up a clear.

With nothing waiting:


1. Rewrite the state file so a fresh chat could carry on from it alone.
2. Finish the answer to the user; end it with one line: "Context at N%: state saved, clearing
   this chat."
3. Call `clear_session` with `session_id: "self"` as the turn's last call. The clear runs once the
   turn ends; the user asked for this standing (2026-12-14), and the app may still ask them.

Auto-compact starts at 95%; 40% leaves room for a long turn, or a few while an answer is awaited. Never clear in the middle of a task
of this chat's own (an uncommitted change, a PR it is shipping): finish it first.

## After a clear

The session start printed the state. Read it, then:

- `list_sessions` with `linked: true`: compare with the Sessions list; a session that reported
  while this chat was clear: read its last events (`list_events`, small limit) and check its PR.
- Answer the user's message as if nothing happened. Do not recap the state unless asked.
- Keep the state file current from here on.

## Briefs for sessions

A session sees only its brief. Keep it short; point at files instead of retelling them:

```
Goal: <what is true afterwards, in one or two sentences, and why the user wants it>
Files: <what to read first, what to change; the base branch, and the PR's target if not main>
Constraints: <decisions already made, files other sessions are changing, what not to do>
Done: <checks that pass, merged or left open, preview pulled, worktree clean>
Report: <PR links, what changed, what was left out and why>
```

For UI work add to Report: the empty gaps measured before and after (px, page and width), and before
and after screenshots of each changed page at 1440 and 375 px.

## Plans get a fresh reviewer first

A plan that spans several sessions or is hard to undo goes to one fresh read-only agent before the
user sees it (user, 2026-12-22). One review, not a loop: apply what holds, then show the plan and say
in a line what the review changed. Smaller plans skip it. Use the `Plan` agent type (it cannot edit
files) with:

```
Review this plan for the CS2 prediction lab; you did not write it. Read only, change nothing.
Plan: <path or text>. The user asked for: <their words>. Read CLAUDE.md and the files the plan names.
1. Check each claim it rests on in the code, data or git history; name every one that is wrong.
2. What is missing, in the wrong order, or breaks something else (saved snapshots, the poller,
   sessions working at the same time)?
3. What is not worth doing, or has a simpler way?
4. Which steps are hard to undo, and is the user asked before each?
Answer: APPROVE, APPROVE WITH CHANGES or RETHINK, then at most 10 points, most important first, each
with its evidence (file:line, command output).
```

## Closing a finished session

Never ask the user whether to archive a session this chat started, or to remove its worktree and
branch (user, 2026-12-23): they cannot know what it still holds, this chat can. Check, then archive:

1. **Work landed**: its PR is merged with green checks (`gh pr view <n> --json state,statusCheckRollup`),
   or its report says why there is none; no other PR of its own is open.
2. **Nothing unsaved**: `git -C <worktree> status --short` is empty, and `git log origin/main..HEAD`
   there is empty or holds only the squash-merged PR's commits.
3. **Nothing only there**: `git status --short --ignored` lists only things that can be made again
   (`node_modules`, `dist`, `.cache`, `.ui-audit`, the Stop hooks' check files). Copy notes, pictures
   or data to the main folder or the shared notes folder first.
4. **Handed over**: its last report is read (`list_events`), what it left out is on the roadmap or in
   the state file, and no question of its own is open.
5. **Not in use**: it is idle, with no process running in its folder.

All five hold: `archive_session` with the checks as the `reason`, and tell the user in one line. One
fails: settle it (message the session, copy the file, note the leftover), then archive. The user hears
of it only when work would be lost, in plain words: what it is and what happens to it. When the app
or auto mode refuses the call, keep the session, note it in the state file, say so in one line and
carry on; do not turn it into a question, and never get around the refusal.

Sessions the user started themselves are theirs: leave them.

## Keep the context small

- Read sessions' reports with `list_events` limit 5-10, not the whole transcript.
- Check PRs with `gh pr view <n> --json state,mergeCommit`, not full diffs.
- Work beyond a few tool calls goes to a session or a subagent, never into this chat.
