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
- **Next**: the order of work, the next step first.
- **Recently done**: the last few merges (PR numbers), so the next clear does not redo them.
- **Notes**: anything else the next turn needs (ports, branches, things not to touch).

No live odds or results: `status.md` has those. No personal details.

## When to clear

At the end of every turn, call `get_usage` (session "self"). When context is 40% or more:

1. Rewrite the state file so a fresh chat could carry on from it alone.
2. Finish the answer to the user; end it with one line: "Context at N%: state saved, clearing
   this chat." Any question to the user goes in the state file too.
3. Call `clear_session` with `session_id: "self"` as the turn's last call. The clear runs once the
   turn ends; the user asked for this standing (2026-12-14), and the app may still ask them.

Auto-compact starts at 95%; 40% leaves room for a long turn. Never clear in the middle of a task
of this chat's own (an uncommitted change, a PR it is shipping): finish it first.

## After a clear

The session start printed the state. Read it, then:

- `list_sessions` with `linked: true`: compare with the Sessions list; a session that reported
  while this chat was clear: read its last events (`list_events`, small limit) and check its PR.
- Answer the user's message as if nothing happened. Do not recap the state unless asked.
- Keep the state file current from here on.

## Keep the context small

- Read sessions' reports with `list_events` limit 5-10, not the whole transcript.
- Check PRs with `gh pr view <n> --json state,mergeCommit`, not full diffs.
- Work beyond a few tool calls goes to a session or a subagent, never into this chat.
