# Checkup
Generated 2026-12-13 by the cleanup skill. Do not edit by hand.

- docs/automation.md: routine "research refresh" last ran 2026-12-12 ("daily 21:00, Nov 22 - Dec 12"); remove it or re-date it.
- data/teams/*.md: the "VRS region ... Singapore is N hours ahead" line has no source tag or date in about 28 team files; add a tag or drop the line (through a PR if the template is in code or docs).
- data/model/modifiers.json: 9z, astralis and legacy modifiers expire 2026-12-13 (today); the next cleanup removes them, or remove them now since the event is over.
- npm run check: passes; the stage-tags test prints a rejected push to a temp remote, harmless noise.
