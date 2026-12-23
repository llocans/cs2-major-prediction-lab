# Design rules

Protected file. Change it only on a `core/*` branch with a PR.

The A2 look (2026-12-13; brand and frame from review round 3, metals and the hero from round 4,
2026-12-14), measured from the mockups the user confirmed on the private design
canvas (2026-12-09 to 12-12). Pages, routes and the build order: `docs/visual-upgrade-plan.md`.

## Character

A dark broadcast look for a site that follows several CS2 events: event art behind the banners,
condensed upper-case headings, big numbers, calm panels. Readable at a glance, with colour and
visuals instead of long tables; never a generic template look. Dark is the reference look; the
light theme follows it. The site's own character comes from its brand (below): a drawn mark and an
arena photo, never a brand colour.

## Hard rules

- Only our theme tokens exist: Tailwind's default colour palette is removed (`--color-*: initial`).
- Each colour has one meaning (below). Data is never coloured by event or decoration.
- Real results use ink, never the accent.
- No glow, no emoji (plain text marks like ✓ ✗ are fine), no decorative shadows.
- Gradients only as dark layers over photos (banners, the header's and the footer's photo, the short
  fade under a see-through header) and the thin fades at the edge of a box that scrolls sideways.
- No decoration that carries no meaning: no accent bars or ticks before headings, no coloured lines
  along banners or the header, no shapes, no plain colour fills presented as branding (user,
  2026-12-14: "classic AI slop"). The one line the frame has is neutral: the thin black line
  along the header's bottom edge (below, "Brand").
- No empty gaps inside a section: two parts of one section sit together, never pushed to the far
  ends of a wide box. The home page's value picks block is centred and only as wide as what it
  holds (user, review round 5, after the same complaint in every round), its text read from the
  left (review round 6). Measured: "Space", below.
- Each fact once on a page: the next event's countdown is on its season tile only, not on the
  hero's button, the Live column or the Upcoming rows (user, review round 6). Between events the
  Live column is the next event's art with one line, "Nothing live until 14 Jan".
- Radius 2-6 px (`sm` 2, `md` 4, `lg` 6); round only for dots and the team logos' box when drawn
  round.
- Numbers are tabular (`font-variant-numeric: tabular-nums`) and right-aligned in tables.
- Every text colour keeps 4.5:1 on every background level and on a hovered page row or panel, in both
  themes (measured by `npm run ui-audit` and `levels.test.ts`; "Background levels", below).
- Mockup markers are not part of the site: no yellow "New" tags, no "[placeholder]" brackets. A
  real unknown reads "TBA".

## Colours

"Signal" (user, 2026-12-14): each colour has exactly one meaning, on every page, in both themes.
Anything that has none of these meanings is neutral.

| Meaning | Dark | Light ("soft") | Where, and nowhere else |
| --- | --- | --- | --- |
| Orange: the model | `#ff7a3d` | `#a54200`; bars and dots `#d65a00` | predicted %, the model's bars, its pick marks on unplayed matches, the what-if outline and bar, the model's marks and lines in charts |
| Red: live | `#ea5d62` | `#cb0a0e` | on now: badge, dot, banner line. Never a match square, never a loss |
| Green: win | `#5fbf8a` | `#006835`; squares, arrows and edges `#008d44` | wins, a pick that came right (also their share, the home hero's), finished stages and events |
| Loss | `#ed8778` | `#a70d2c` | losses, W/L marks, eliminated teams, a pick that went wrong; full strength also fills an upset square, with a small ✗, and outlines an upset's card on Accuracy |
| Loss, soft | `#985750` | `#be6169`; as a square `#ebb4b8` with a full-strength edge | match squares and their match's edge only: the favourite lost a close one |
| Ink (`ink`) | `#ecebe6` | `#15171b` | selected or active (tabs: an ink underline; a selected item) and keyboard focus |

- Neutral (greyscale) is everything else: upcoming badges (outlined), links, the Pick'Em tape and
  tag, "In use", the logo mark, the simulating badge, errors and status problems, a change in a
  rating, a rank or a chance (the sign or arrow says which way), best and worst map.
- Calibration has no colour of its own: an orange dot for "what we said", an ink ring for "what
  happened".
- A selected or active thing is never orange.
- Text on a filled live badge is the page ground (`#131012` on the dark boards).
- The soft loss stays quiet (3:1 on the page and on a panel, in a light square by its edge) and clearly
  apart from the full loss colour.
- The model's pick on a finished match: the favourite's pre-match % on its row, in the win colour with ✓
  if it won, in the loss colour with ✗ if it lost (no line through the %: a newcomer read that as a
  cancelled match; user, 2026-12-22). The colour sits only on the pick, never on the whole match, so a
  losing team is never green. In light it stands on a chip (user, 2026-12-22: the old marks blended in),
  its own colour over the box shade, 20% green or 18% red, the same on every level. In dark there is no
  chip, only its room, so nothing moves between the themes, and the colours are mixed 70% with the muted
  ink so a played bracket stays calm. Chips under each other are equally wide and line up.
- A match card on an opened Accuracy stage has the same ✓ ✗ mark; its left edge has its square's colour,
  and an upset's card is outlined in the full loss colour all round, so it is not read as a close loss
  (user, 2026-12-23).
- The Playoffs final stands out without colour of its own: a larger card, a neutral edge and a
  "Final" label.
- Market odds keeps the win and loss colours for money: units won in the win colour, units lost
  in the loss colour (a bet that came right or went wrong is a result).
- Metals mean a top-three place: gold `#e3bb4f` / `#7a5d0c`, silver `#b9c2cc` / `#3f5b78`, bronze
  `#c88d60` / `#8b5430` (dark / light). They appear only on the Teams page's top three (the rank
  number and the card's top edge), on a finished event's podium (each of the first three steps'
  place and top edge, with a faint wash of its metal) and on its champion card (the gold top edge,
  the "Champion" label and a faint gold wash; review round 4, 2026-12-14). Never on data, never as
  a win colour.
- The site has no brand colour: its frame (header, footer, site-wide banners, headings) is neutral.
  A blue and a violet brand colour were tried in review round 3 and dropped (2026-12-14).

### Telling the colours apart

Added 2026-12-22: the first light theme passed the contrast check, yet its green and red read as grey and
as each other from afar. The limits are our own numbers, none of the guides read gives one: they sit just
under what the dark theme measured, which the user finds easy to read. Colourfulness is OKLCH chroma
(0 is grey), distance is OKLab.

| Limit, both themes | At least |
| --- | --- |
| Win, loss, model, live and a finished pick's two colours: colourful | 0.085 |
| Win to loss, also as finished picks | 0.155 apart |
| A finished pick to grey text (`ink-3`) | 0.085 apart |
| Loss to model | 0.06 apart |
| Loss to live | 0.075 apart |
| Live to model | 0.085 apart |
| Match squares to each other, as red-blind and green-blind viewers see them | 0.08 apart |

- In light no status colour is mixed with grey.
- Text uses the deep shade (4.5:1). Bars, dots, squares, arrows and edges may use a brighter one (3:1).
- Never colour alone: ✓ and ✗ stay on every pick, and an upset square has its ✗ in both themes. Dark
  breaks one limit: a won and an upset square are 0.034 apart to a green-blind viewer. There the ✗ does
  the work; the limit is not lowered for it.
- Coloured words under 20 px are at least semi-bold (600): thin strokes lose their colour in light.

Checked by `colours.test.ts` on the tokens; the old light colours break eight of the limits.

### Ground and ink

| Token | Dark | Light ("soft") | Use |
| --- | --- | --- | --- |
| `page` | `#0e0f12` | `#e7e4dc` | the page |
| `panel` | `#1b1c20` | `#f1efe8` | on the page: cards, bracket groups |
| `box` | `#28292d` | `#fbf9f2` | in a panel: matches, steps |
| `rule` | `#343539` | `#d4d2cb` | lines around and inside panels and boxes |
| `rule-2` | `#414246` | `#c2c0b9` | outlined buttons, fields and badges |
| `ink` | `#ecebe6` | `#15171b` | text, real results |
| `ink-2` | `#c9cbd0` | `#2c3036` | secondary text |
| `ink-3` | `#a1a4ab` | `#4b4f56` | labels |
| `ink-4` | `#979ba3` | `#53575e` | muted text, "to play" outlines |

The header and the footer stay dark in both themes (`.brand-frame`: `page` `#0b0c0f`, `panel`
`#1b1c20` for its menus, `ink` `#ecebe6`, `ink-3` `#a3a6ad`; lines and live as in the dark theme).

The light theme was chosen over a brighter tone (today's `#f5f4ef`, "a flashbang") and a darker
"dim" one (user, 2026-12-11). Tokens live in `site/src/theme.css` (Tailwind classes such as
`bg-panel`, `text-ink-4`, `bg-live`, `bg-upset`, `bg-loss-close`).

### Background levels

Picked by the user (2026-12-22) after "whatever is on top gets a bit lighter". Lightness is CIE L*,
0 black to 100 white.

1. Three levels, named by what they are. Page: the ground of a page, of a team's own dialog and of the
   phone's full-screen menu. Panel: what sits on the page (cards, bracket groups) or floats over it (a
   menu, a phone sheet, a note that opens, the what-if bar), never see-through. Box: what has its own
   edge inside a panel (a match in a bracket group or an opened stage, a step in a format).
2. One order: a panel only on the page, a box only in a panel, the page's shade never inside either.
   What would be a box in a box is a fill or a line. An opened row's detail stays in its panel's shade.
3. On top is lighter, in both themes: at least 5.5 L* in dark and 3.4 L* in light between neighbours.
   These numbers are our own: none of the guides read gives one. Lighter-on-top is the common rule for
   dark themes (Material, Apple, Carbon); for light it is our choice, Carbon alternates two shades.
4. Fills are not levels. They are a thin layer of the ink (in light a warm dark, so cream stays cream)
   over whatever they lie on, so they show on every level: lighter in dark, darker in light. Hover 5%
   in dark, 3% in light (5% would take a panel to the page's shade); chips and a selected row 8%;
   the track of a bar 14%, so its full length shows; the what-if % hovers in 10% of the model's orange.
5. A heading strip is its panel's own fill, 6% in dark and 10% in light (less would land on the page's
   shade), or the event's colour at 8% on an event's pages, e.g. the home board's column heads and the
   Swiss record groups' heads. Text on it is ink, `ink-2` or `ink-3` only.
6. A tinted panel (Advanced, Eliminated, the champion, the podium, a live stage) is a panel: at least
   2.5 L* lighter than the page and near a plain panel's lightness, its colour in its edge too.
7. Every box has a `rule` edge. Lines are for edges and separators, never a fill; the 1-2 px gaps of a
   joined grid count as lines.
8. Text on chips, strips and selected rows is ink, `ink-2`, `ink-3` or a win or loss mark, not `ink-4`.
   "Live" as a word stands on the page or a panel; anywhere else it is the filled badge.
9. The level belongs to the part, not the page: the same part has the same level everywhere and at
   every width.

The class says the level: `bg-page`, `bg-panel`, `bg-box`; `bg-fill`, `bg-track`, `hover:over-hover`
and `over-fill` for what lies over one. Checked by `npm run ui-audit` on the drawn pages (kind `level`)
and by `levels.test.ts` on the tokens and the class names.

### Event colour

Each event has one colour in its config (`look.colour`, e.g. BLAST Malta `#9b7bff`). It appears on
event cards (top line and the large mark, `look.mark`, a short name; the full name is printed
under it), as the line in the event switcher and on a plain banner (no art yet, with its bottom
line before the event starts). On the event's own pages it leads: the edition line of its name
("SINGAPORE 2026" under "PGL MAJOR"), a wash over the right of its banner art, the banner's bottom
line before the event starts, and its heading strips. Nowhere else. A live banner's line is the live red, a finished
one's the finished green. Never for data, never for text that must be read on its own, and never
the live red itself.

## Themes

- Both themes stay. They follow the system setting until the viewer picks one with the sun/moon
  button at the right end of the header (saved in the browser). Both use the same tokens.
- Hero banners, the image band of event cards, the header and the footer stay dark in both
  themes: the art is made for a dark layer, and the header and footer are the broadcast's bar.
- Team logos use their light versions on light pages and dark versions on dark pages.

## Type

- Headings and big numbers: Barlow Condensed 600-800, headings in upper case.
- Text: IBM Plex Sans 400-600, 12-14 px in panels.
- Both SIL OFL, self-hosted (no Google Fonts call from the site), with system fallbacks
  (`'Arial Narrow'`, `system-ui`).

## Sizes

For new and changed code: pick from these, no in-between values. They are the sizes the site already
uses most; older code with others stays as it is until someone changes that part anyway.

- Text sizes in px: 12, 13, 14, 16, 20, 24, 32, 40, 48, 64. Running text and labels 12-16 (nothing
  under 12), headings and numbers from 16 up.
- Spacing in px (padding, margin, gap): 0, 1, 2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64. Up to
  12 inside a component, 12-24 between the parts of a section, 32 and up between sections.
- `size-scale.test.ts` fails on a new value outside these. Today's exceptions are listed
  per file in `size-scale-exceptions.json`; that list only gets shorter.

## Space

The complaint of every A2 review round (user, 2026-12-14: "you keep repeating the same problem"):
content pushed to the two ends of a wide box with a big empty middle. So space is measured, not
judged by eye.

- Group, don't spread: a label and its value, a title and its note, squares and their count sit
  together. A note or link follows its heading; a count follows its squares; a value follows its
  name. No `justify-between`, `ml-auto` or `1fr` column that sends the second part to the far end
  of a wide box.
- Columns are as wide as what they hold (`minmax(0, max-content)`, a fixed width, or one grid for a
  list so values line up), never a `1fr` stretch with short content. What is left over stays at the
  end of the row, not between its parts.
- Cap and centre: running text at most 85 characters a line (`max-w-prose`); a block that holds
  little is only as wide as its content, centred when it stands alone.
- Measured by `npm run ui-audit` at 1440, 1024 and 375 px; it fails on two neighbours in a row at
  least 96 px and 25% of their box apart, on a box that much taller than what it holds (or with two
  parts that far above each other), and on lines over 85 characters. It warns, with an amber box on
  the picture, about a block that ends at least 160 px and a third of the row above its neighbour,
  and about a gap in a box under 400 px (a card, a list row) that is not a column of numbers.
- A card beside a taller one: its rows share the height, or it ends where its content ends. Never an
  empty block under the last row.
- Two ways out, both in the code: `data-chart` on a chart, where a position is a value (axis ends,
  bars, the podium's steps); `data-spread="<reason>"` on a gap the user agreed to (a dialog's bar:
  back at its start, close at its end; a Swiss group not drawn yet, which keeps its place). The
  audit lists each `data-spread` with its reason.
- What the audit only warns about, and a block alone on a wide row, which it cannot see, is the
  `ui-reviewer` agent's first check.

## Images

- Untouched generated images behind heroes and event cards, under a dark gradient layer: event art
  with a grain texture, the site's own photos (the home hero, the site-wide banners, the footer)
  with fine horizontal scan lines, the texture of a stage screen up close. No other filters
  (duotone, halftone and dither were tried and dropped).
- No logos, text, Valve agents or maps in the art; prompt, seed and model kept in `docs/art.md`.
  Files: `site/public/art/<event-id>.webp`.
- The home hero's operator image belongs to the home page only. The arena image
  (`site/public/art/brand-arena.webp`) is the brand's: the site-wide banners (All events, Teams,
  Track record, Methodology), the footer, and the header on a page without a top image. An upcoming
  event's banner shows its photo across the whole banner in its own colours, with a short fade
  in the page colour behind the text only.
- The home hero's photo is never wider than 1280 px, centred, its sides fading into the dark
  ground: the hero is about as tall at every wide width, so a full-width photo zoomed in the
  wider the screen (user, review round 6). From 1280 px up it shows the same crop.
- An event without art gets a plain banner in its event colour.
- A faint, grey, oversized team logo may sit behind a team card (Teams page only).

## Brand

Picked in review round 3 (user, 2026-12-14), after a blue logo block and coloured lines were
rejected as having nothing of its own.

- The mark: a % sign whose upper ring is a gun sight (a ring with a crosshair gap inside it) and
  whose lower dot is the hit: the odds, aimed (`SightMark` in `site/src/components/Brand.tsx`).
  Drawn in the frame's ink, never filled with a colour, never on a coloured block.
- The name is one unit: the mark, then "CS2" over "PREDICTION LAB" in Barlow Condensed 800.
- The header sits on the page's own top image (the home hero, a site-wide banner, an event's
  banner), which runs up under it behind a short dark fade: one photo per page, no seam. On every
  page and in both themes a thin solid black line closes the header (user, review round 6; the
  see-through light line of round 5 read as white).
  A page without a top image shows the arena's lights, out of focus, in the header itself.
- The header text over a photo keeps 4.5:1 against the photo's dark ground; the element names that
  ground in `data-ground` so `npm run ui-audit` can measure it.
- The home hero says what the site is: the title "AI vs MARKET" ("AI" in the model's orange,
  "vs" smaller, "Market" in ink) over two lines, "AI model's odds against the bookmakers." and
  "Value picks before each game." (review round 5). "AI" is the user's choice, made knowing the
  model is team ratings plus a Monte Carlo simulation; the Methodology page says what it is.

## Real vs predicted

- Real result: solid ink, bold winner, score shown.
- Predicted: orange (the accent), the probability as a percentage, a dashed connector in the bracket.
- What-if (a click on a team still to play): the winner marked W* with an accent outline, an accent
  "What-if" bar that names it and has "Reset", odds shown with changes from the real ones. Nothing
  is saved and nothing is written to a file.
- Selected team: none when a page opens; clicking it again or the panel's ✕ clears it.

## Brackets and squares

- Bracket lines and connectors are SVG using the same tokens. In the Swiss bracket, each group is
  followed by two short arrows in the gap: `win` pointing up-right (where its winners go) and
  `loss` pointing down-right (where its losers go), same length and angle everywhere. Each starts
  where its tip lands beside its target box; it points the way and does not reach the box. Solid
  once the group is played, dashed while it is still predicted.
- Each Swiss record group is one panel (a header strip with record, format and tag, then the matches,
  each a box); the Advanced and Eliminated boxes are panels tinted with the win and
  loss colours.
- Match squares (Accuracy, Track record, a team's last 5): one square per match, filled win, close
  loss (in light pale with an edge) or upset (with a small ✗); a match still to play is an empty box with an `ink-4` outline. Gaps between rounds;
  the bracket size comes from the config. On Track record below 1024 px they are 14 px and wrap by whole
  rounds, the count beside the stage's name (user, 2026-12-23): on one line they were 4-7 px wide.

## Team names and logos

- The event's team names in headings, the playoff bracket and tables; short names (Liquipedia's
  `TeamShort`, e.g. NIP, LVG) in running text and tight spots, the Swiss bracket included (full
  name on hover and in the team panel). Never a third, longer variant.
- Team logos (from Liquipedia, light and dark versions) sit before the name in tables, brackets,
  cards and the team panel heading, in a fixed box so names line up. Never in running text, never
  instead of the name, never recoloured or dimmed (the faint logo behind a Teams card is the one
  exception).
- No organiser logos (trademarks) and no trophy images (none found with a usable licence, and a
  trophy is itself a copyrighted design; checked 2026-12-14): an event is shown by its name, colour
  and art.

## Phone

- Works from 375 px wide with no sideways page scroll; checked at 1440, 1024 and 375 px.
- Header below 1024 px: logo, the theme button and a menu button; the event switcher lives in
  the full-screen menu.
- Event tabs scroll sideways with the active one in view; wide tables scroll inside their box with
  the team column fixed and a fade at the edge.
- The team panel opens as a bottom sheet on the stage page and full screen from Teams.
- Tap targets at least 24 px or well spaced; the phone menu rows and the main buttons 44 px high,
  as drawn.

## Behaviour

- The simulation never blocks the UI (Web Worker). While it runs, predicted accent numbers on
  screen pulse (grey instead with reduced motion) and a neutral "Simulating changes…" badge shows
  at the end of the bracket legend (its space kept while idle, so the page never moves); steady
  accent numbers always mean final. Finished results are cached in the browser, so an unchanged
  page shows final odds at once.
- The theme switch cross-fades the page in about 0.3 s (instant with reduced motion); hovers keep
  their instant colours (user, review round 6).
- Dates are day first, "11 Dec", kickoffs included ("11 Dec 14:00").
- Kickoff times show in the visitor's time zone with one "(UTC+2)"-style label per list.
- Status (upcoming, live, finished) comes from dates and results, never typed by hand.
- Data and results are shown in the UI; chat replies stay short.

## Routes

Hash routes, so the built site works on any static host. The list is the code: `Route` and
`parseHash` in `site/src/lib/router.ts` (tests in `router.test.ts`). Site-wide pages sit at the top
(`#/teams`), an event's pages under `#/e/<event-id>/`. What is on screen that a visitor may want to
share or go back to (an opened row, a filter, a what-if) is in the address; links from before the
multi-event site keep working by redirect.
