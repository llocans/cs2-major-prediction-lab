# Event art: local image generation

How banner art for the site is made (the A2 visual upgrade,
`docs/visual-upgrade-plan.md`). Free and offline: an
open image model runs on the user's Mac (Apple M5 Pro, 24 GB). Nothing here runs in CI, the
poller or the site build; the site only ever gets finished image files.

## Tool and model

| | Choice | Licence | Source (checked 2026-12-10) |
| --- | --- | --- | --- |
| Runner | mflux 0.24.0 (MLX, Apple Silicon) | MIT | [GitHub](https://github.com/mflux-community/mflux), [PyPI](https://pypi.org/project/mflux/) |
| Model | FLUX.2 klein 4B, 8-bit copy `mflux-community/flux2-klein-4b-mflux-q8` (8.6 GB) | Apache 2.0, no login | [model card](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B), [8-bit copy](https://huggingface.co/mflux-community/flux2-klein-4b-mflux-q8) |

Why this model: the roadmap first named FLUX.1 schnell, which mflux now lists as a legacy option
(and its download needs a Hugging Face login). klein 4B is newer, Apache 2.0, the smallest
download and the fastest. Z-Image Turbo (Apache 2.0, 11 GB at 8-bit) is the fallback if
photorealism falls short. Not usable: FLUX.1 dev, FLUX.2 klein 9B and DreamLite (non-commercial
licences).

## Setup (on the Mac, outside the repo)

Installed 2026-12-10: uv (Homebrew), Python 3.13 through uv, mflux through uv, the model in the
Hugging Face cache. About 11.5 GB in all. The full install log, what lives where, and the
commands that remove everything are in `~/Documents/image-gen-mflux/README.md`; the images live
in its `runs/` folder, one folder per batch with the exact commands (`commands.sh`).

Two traps, both hit on the first day:
- `uv tool install mflux` without `--python 3.13` picks the Mac's own Python 3.9 and silently
  installs a 2024 version (0.2.1). Install with `uv tool install --python 3.13 mflux`.
- `--model flux2-klein-4b --quantize 8` ignores the 8-bit download and fetches the 16 GB original.
  Name the 8-bit copy instead (below).

## Making an image

```zsh
mflux-generate-flux2 \
  --model mflux-community/flux2-klein-4b-mflux-q8 --base-model flux2-klein-4b \
  --seed 42 --steps 4 --width 1920 --height 640 \
  --prompt "..." --make-conf --output name.png
```

- About 10 s per 1920x640 image, peak memory about 6 GB (2026-12-10). Several seeds in one run:
  `--seed 7 21`. Width and height are multiples of 16.
- Each image carries its prompt, seed, model and settings inside the PNG (`mflux-info <image>`)
  and in `<image>.metadata.json` next to it (`--make-conf`). Keep both with the image, like any
  other source.

## Rules for the art

- No logos, no text in the image, no real people.
- Nothing that copies Valve's assets: no CS2 agents, maps, weapon skins or the Major trophy.
  Generic scenes only (an arena, smoke, concrete, a silhouette); the model cannot draw the real
  ones accurately anyway.
- One prompt template and a fixed seed per event, so an event's art can be made again.
- A finished banner goes into the repo as `site/public/art/<event-id>.webp` (1920x640, about
  30-60 KB): `node scripts/art-webp.ts <image.png> <event-id>`, then name it in the event's
  `look.banner` (with `look.bannerPosition` if the subject is off-centre) and add it under
  "Banners in the site" below. The full-size PNGs stay in the local `runs/` folders.

## Banners in the site

| Event | File | Image | Prompt, seed, model |
| --- | --- | --- | --- |
| Every event's Pick'Em tab | `pickem-wip.webp` | scaffolding and a work floodlight in a dim hall, "work in progress" (user, 2026-12-14) | `runs/2026-12-14-pickem-wip/scaffold_seed_21.metadata.json`: "a construction site inside a dim concrete arena hall, steel scaffolding, wooden planks, stacked crates and a single work floodlight cutting through dust, empty, low-key cinematic photograph, dark, deep shadows, cold blue light with muted amber highlights, haze, heavy film grain, no people, no text, no letters, no logos", seed 21, FLUX.2 klein 4B 8-bit, 4 steps |
| The home hero; for now the banner of All events, Teams, Track record and Methodology | `operator.webp` | operator (chosen for the home hero on the canvas, 2026-12-10; the user kept it on home, 2026-12-14) | `runs/2026-12-10-cs-themes/operator_seed_7.metadata.json`: the "operator" prompt, seed 7, FLUX.2 klein 4B 8-bit, 4 steps |
| The site's brand image (brand A "Arena", picked in review round 3): header, footer, site-wide banners | `brand-arena.webp` | an empty arena under its lighting truss, light beams in haze | `runs/2026-12-14-brand-2/seats_seed_21.metadata.json`: "a dark empty esports arena seen from the stage, rows of empty seats rising into darkness, thin cold white light beams from a lighting truss cutting through haze" + brand style line, seed 21 |
| PGL Major Singapore 2026 | `pgl-major-singapore-2026.webp` | a back lane between Peranakan shophouses, crates and pallets | `runs/2026-12-14-event-art/singapore-lane_seed_21.metadata.json`: "a narrow back lane between old Peranakan shophouses in Singapore at night, ornate pastel facades with shuttered windows, wet tiled ground, stacked wooden crates and pallets, a single warm lamp, humid air, teal and amber light" + style line, seed 21 |
| BLAST Bounty Winter 2027 (Malta) | `blast-bounty-winter-2027.webp` | a courtyard in Valletta's limestone bastion walls over the harbour | `runs/2026-12-14-event-art/malta_seed_21.metadata.json`: "a sunlit courtyard inside the honey-coloured limestone bastion walls of Valletta, Malta, stone arches, stacked wooden crates and sandbags, the harbour below at dusk, deep violet sky" + style line, seed 21 |
| PGL Bucharest 2027 | `pgl-bucharest-2027.webp` | the Palace of the Parliament's columns in fog, crates on the plaza | `runs/2026-12-14-event-art/bucharest_seed_7.metadata.json`: "a concrete plaza with stacked crates and sandbag barricades in front of the monumental neoclassical columns of the Palace of the Parliament in Bucharest at night, golden floodlights, cold fog" + style line, seed 7 |
| IEM Kraków 2027 | `iem-krakow-2027.webp` | St. Mary's towers over a wet market square, sandbags and crates | `runs/2026-12-14-event-art/krakow_seed_7.metadata.json`: "a wet cobblestone square in Krakow's old town at night with stacked wooden crates and sandbag barricades, the gothic red-brick towers of St. Mary's Basilica behind, cold blue light, warm lamplight" + style line, seed 7 |
| PGL Cluj-Napoca 2027 | `pgl-cluj-napoca-2027.webp` | St. Michael's tower over the main square in fog, crates in front | `runs/2026-12-14-event-art/cluj-napoca_seed_21.metadata.json`: "the tall gothic stone tower of St. Michael's Church above the main square of Cluj-Napoca, Romania at night, stacked crates and concrete barriers in the foreground, cold fog, warm streetlights" + style line, seed 21 |
| BLAST Open Singapore 2027 | `blast-open-singapore-2027.webp` | a sandbag and crate position on the water, two towers joined by a deck across the bay | `runs/2026-12-14-event-art/singapore-bay_seed_7.metadata.json` (made for the Major, not used there): "a fortified rooftop position with sandbags, concrete barriers and stacked crates above Singapore's Marina Bay at night, three tall hotel towers joined by a rooftop deck across the dark water, humid haze, teal and amber city glow" + style line, seed 7 |
| IEM Rio 2027 | `iem-rio-2027.webp` | a rooftop with sandbags and crates over Rio's hillside houses, a mountain over the bay | `runs/2026-12-14-round6-art/rio_seed_7.metadata.json`: "a rooftop position with sandbags, stacked wooden crates and concrete barriers above the hillside favela houses of Rio de Janeiro at night, the Sugarloaf mountain over the dark bay behind, humid haze, teal and warm amber light" + style line, seed 7 |

The brand image uses the style line "…, low-key cinematic photograph, very dark, deep black shadows, haze, heavy film grain, empty, no people, no text, no letters, no numbers, no signs, no logos, no flags" (FLUX.2 klein 4B 8-bit, 4 steps, 1920x640, WebP quality 0.5); the batch, with the prompts not used (an LED wall, tried as brand B; a truss from below; a broadcast desk), is in `runs/2026-12-14-brand-2/commands.sh`.

The 2026-12-14 event banners share one style line, "…, low-key cinematic photograph, dark, deep shadows, haze, thin drifting smoke, heavy film grain, empty, no people, no text, no letters, no signs, no logos, no flags", and all use FLUX.2 klein 4B 8-bit, 4 steps,
1920x640; WebP at quality 0.5 (`--quality 0.5`, 58-99 KB: the grain does not compress below that).
## Tests

- 2026-12-10, first test: one Singapore banner. Mood right (dark, smoke, grain, concrete in
  front), but a generic skyline, not recognisably Singapore.
- 2026-12-10, CS-themed batch (`runs/2026-12-10-cs-themes/`): 8 generic scenes, seeds 7 and 21,
  one shared style line, 11-15 s each. Judged by eye at full size:
  - Good: **arena** (stage, light beams, crowd silhouettes; the most "event" of all),
    **desert alley** (sandstone arch and doors; feels like classic CS without copying a map),
    **operator** (helmet silhouette in a backlit doorway), **crates** (containers and a light beam).
  - Usable: **trophy** (a generic cup under a spotlight, confetti), **shell casings** (seed 21;
    seed 7 has a bent, malformed casing).
  - Not usable: **smoke corridor** (the smoke looks like a pasted-in cotton cloud) and
    **player desk** (faces show despite "from behind", and garbled text and logo shapes appear on
    screens and chairs).
  - Lessons: scenes without people or text work best; anything with screens, signs or faces
    brings garbled letters. Seeds change the framing, not the quality.
- 2026-12-10, in the A2 mockup on the design canvas (arena, desert alley, operator behind the
  hero, untouched, with a dark layer and grain; Tweaks for image, darkness, grain and height).
  Post-processing filters were tried first (duotone, halftone, dither, scanlines, blur): the user
  found them bad, so images stay untouched apart from the dark layer and grain. Verdict: the
  **operator** looks really good; the **arena** is good, but its garbled screen text gives away
  that it is generated. Rule from this: no readable surfaces (screens, signs, banners) in a
  scene, or ask for them blank or dark.
- 2026-12-11, event banners for the "Upcoming" cards (`runs/2026-12-11-event-banners/`): one city
  scene per event, 1536x512, seeds 7 and 21, a shared style line asking for no people, signs or
  text. Used on the canvas: Malta (Valletta's walls over the harbour, seed 7), Bucharest (Palace of
  the Parliament in fog, seed 21), Kraków (gothic brick towers over a wet square, seed 7) and
  Singapore (Marina Bay, seed 21). The first three read as their city; Singapore's skyline is
  still generic, as in the first test.
- 2026-12-14, Pick'Em "work in progress" (`runs/2026-12-14-pickem-wip/`): three scenes (armorer's
  workbench, scaffolding in an arena hall, unfinished bunker corridor), seeds 7 and 21, about 12 s
  each. All clean of text and people; the scaffolding (seed 21) reads as construction at a glance
  and keeps its left side dark for the heading.
- 2026-12-14, event banners mixing a CS mood with each city (`runs/2026-12-14-event-art/`, review
  round 2: "each event must have its own unique banner"): crates, sandbags and concrete set in
  Singapore (two scenes), Malta, Bucharest, Kraków and Cluj-Napoca, seeds 7 and 21, about 15 s each.
  All clean of people and text. Singapore's shophouse lane reads as Singapore where Marina Bay
  scenes stayed generic (as on 2026-12-10); Kraków seed 7 has one small lit shop sign, too small to
  read.
