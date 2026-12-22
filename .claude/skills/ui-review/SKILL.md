---
name: ui-review
description: Check site pages after a UI change, or when asked to review, check or tidy the UI. Picks the cheapest check that fits the change - the measured audit (npm run ui-audit, free) always, the ui-reviewer agent (Sonnet, ~100k tokens) only for layout changes, new components or pages, or when the user asks.
---

# ui-review

Argument: routes to check (`#/`, `#/e/<event-id>/stage/stage-1`, `#/e/<event-id>/market/stage-1`,
`#/teams`, ...; `site/src/lib/router.ts` has them all) or nothing for the pages the branch changed
(`git diff origin/main...HEAD -- site engine`; on a long-running branch, diff against that branch).

The builder misses small things in their own work, but a full review costs about 100k tokens. So the
free measured audit runs on every change, and the fresh-eyes reviewer only where a human-like look
pays off.

## 1. Pick the tier

| The change                                                               | Tier  |
| ------------------------------------------------------------------------ | ----- |
| Wording, a colour or token, one value or label, a bug fix inside a component, docs | light |
| Layout or spacing of a section, a new or reworked component, a new page, a new state (empty, loading, what-if) | full |
| The user asks for a review, or a release before a stage                  | full  |

When unsure, use light: the audit still runs, and CI runs it again on the PR.

## 2. Light (no agent)

1. `npm run ui-audit` and fix every failure until it reports 0 (the Stop hook also runs it when the
   turn ends, and stamps a pass). An empty gap (`spread`) is fixed by grouping: the parts sit
   together, the box is capped or centred (docs/core/design.md, "Space"); never by a smaller
   threshold or by hiding the part. `data-chart` only on charts, where a position is a value;
   `data-spread="<reason>"` only for a gap the user agreed to (the report lists each one).
   A wrong shade (`level`) is fixed by the class that names what the part is: `bg-page`, `bg-panel` on
   the page, `bg-box` in a panel, `bg-fill` for chips and tracks, `hover:over-hover` for hover.
   A box much taller than what it holds (`hollow`) is fixed by letting its rows share the height or
   by ending the box where its content ends.
   `<page>-<width>-<theme>-gaps.png` shows each failing gap boxed in red. Amber boxes are warnings
   (`uneven`, `spread-narrow`): look at the ones your change caused.
2. Look at the changed pages' full-page 1440 px screenshot (`.ui-audit/<page>-desktop-dark.png`)
   for the layout as a whole, then the 1-2 `-blockN.png` screenshots that show the change (desktop
   and mobile), not every page.
3. A change to something a visitor clicks (what-if, menus, dialogs, theme): run
   `npx vitest run site/tests` (a few seconds; part of `npm run check`). It clicks through the
   development build and fails on any React warning. A new kind of click gets a test there.
4. Say in one line what you checked, with the audit's count of failures.

Sizes: new and changed code uses the scale in docs/core/design.md ("Sizes");
`site/src/lib/size-scale.test.ts` fails on any other text or spacing size and says how to shorten its
list of old exceptions. Never add to that list to get a new value through.

## 3. Full

1. Light steps 1-3.
2. Layout: run `design:design-critique` on the changed pages' full-page screenshots at 1440 and
   375 px (dark), asking about hierarchy, grouping and empty space only (the audit covers the
   rest). Treat its findings like the reviewer's (step 4). Skip it if the plugin is not installed.
3. Start the site (`preview_start` name `site`; use the port it reports) and run the `ui-reviewer`
   agent once, with the URL, only the changed routes, a one-line summary of the change, and anything
   already decided with the user (so it does not re-report it). A live or upcoming event that today's
   data cannot show: start `site-states` instead (`site/src/lib/preview.ts`).
4. Go through every finding: fix bugs, clear improvements and nits within the agreed design; for
   findings marked "(needs the user's choice)" give 2-3 options and ask (memory "UI options first");
   a skipped finding gets a one-line reason. Log open choices in `docs/roadmap.md`.
5. Re-check with the audit. Run the reviewer a second time only when the fixes changed layout, and
   then only on the affected routes, asking it to verify the listed fixes.
6. Report in a few lines: fixed, waiting for the user's choice, skipped and why.

## Variants (before a change, when the user has to pick)

`#/lab` in any development server (5173, 5174) and the `site-states` build (port 5175) shows two to four versions of one section next to each
other, in both themes and at 1440, 1024 or 375 px, with the site's real components. It is never in the
normal build (`site/src/lib/lab-build.test.ts`).

1. Give the real component one optional prop for what differs; its default is what the site shows.
2. Add an entry to `site/src/lab/experiments.tsx`: `id`, `title`, `question`, `width` and the
   variants, each `{ name, render: () => <Section layout={…} /> }`. A is always today's version.
   Use frozen data (the finished Singapore event, `site/fixtures/`), never today's date.
3. Send the user `#/lab/<id>` and a screenshot. `?width=375` and `?theme=light` narrow it down.
   A choice about the whole site (colours) uses site variants instead: `{ name, search }` plus
   `pages`; each frame is the real site opened with that `?…` option (`site/src/lab/light.ts`).
4. After the pick: make it the default, then delete the entry and the prop.
