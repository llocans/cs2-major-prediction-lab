/**
 * The measurements behind `scripts/ui-audit.ts`. `measure` runs inside the browser page
 * (Playwright serialises it), so it must stay self-contained: no imports, no outside variables.
 */

export interface Issue {
  kind:
    | 'page-scroll'
    | 'cut-off'
    | 'scroll-box'
    | 'sticks-out'
    | 'too-wide'
    | 'overlap'
    | 'contrast'
    | 'tap-target'
    | 'spread'
    | 'spread-narrow'
    | 'hollow'
    | 'uneven'
    | 'long-line'
    | 'level'
    | string
  detail: string
  /** Where on the page (document coordinates), for issues the audit draws on a screenshot. */
  rect?: { x: number; y: number; width: number; height: number }
}

/**
 * Two neighbours in a row may sit this far apart at most: a gap counts when it is at least
 * `SPREAD_MIN_PX` wide and at least `SPREAD_MIN_SHARE` of the box they sit in. In a box under
 * `SPREAD_MIN_BOX` wide (a card, a list row) it does not count when the second part lines up with
 * the same part of another row: that is a column (a bracket's scores, a list's %).
 * docs/core/design.md, "Space". Repeated inside `measure`, which cannot see outside variables; a
 * test keeps them equal.
 *
 * The same two limits go for empty height (measured on every page on 2026-12-22: real problems
 * started at 103 px and 30%, ordinary padding ended at 74 px): a box taller than what it holds, or
 * two parts of one box far above each other (`hollow`, a failure), and a block that ends far above
 * the one beside it (`uneven`, its own limits below; a warning: often a side box that is simply
 * short). A gap in a narrow box is a warning too (`spread-narrow`): today's are cards with something
 * in each corner, which the user picked.
 */
export const SPREAD_MIN_PX = 96
export const SPREAD_MIN_SHARE = 0.25
export const SPREAD_MIN_BOX = 400
/** A block must end this far above its neighbour to be listed as `uneven`. */
export const UNEVEN_MIN_PX = 160
export const UNEVEN_MIN_SHARE = 0.33
/** Longest readable line, in characters (docs/core/design.md, "Space"). */
export const LINE_MAX_CHARS = 85

/**
 * The smallest lightness step (CIE L*, 0-100) between a background level and the one it sits on, in
 * the dark and the light theme, and for a tinted panel (docs/core/design.md, "Background levels").
 * Our own numbers: no guide gives one. Also used by `site/src/lib/levels.test.ts` on the tokens, and
 * repeated inside `measure`.
 */
export const LEVEL_STEP_DARK = 5.5
export const LEVEL_STEP_LIGHT = 3.4
export const LEVEL_STEP_TINT = 2.5

export interface Measured {
  /** Real problems: the audit fails. */
  failures: Issue[]
  /** Worth a look, listed in the report. */
  warnings: Issue[]
}

/** Runs in the page. Keep it self-contained: it is serialised into the browser. */
export function measure(mobile: boolean): Measured {
  const failures: Issue[] = []
  const warnings: Issue[] = []
  const describe = (el: Element): string => {
    const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
    const tag = el.tagName.toLowerCase()
    const label =
      el.getAttribute('aria-label') ?? el.closest('[aria-label]')?.getAttribute('aria-label')
    return `<${tag}> "${text}"${label ? ` in "${label}"` : ''}`
  }
  const visible = (el: Element): boolean => {
    const rect = el.getBoundingClientRect()
    if (rect.width < 2 || rect.height < 2) return false
    // Also false inside a closed <details> and under opacity 0.
    return el.checkVisibility({
      contentVisibilityAuto: true,
      opacityProperty: true,
      visibilityProperty: true,
    })
  }
  const clippedByAncestor = (el: Element, stop: Element): boolean => {
    for (let p = el.parentElement; p && p !== stop; p = p.parentElement) {
      const overflow = getComputedStyle(p).overflowX
      if (overflow === 'auto' || overflow === 'scroll' || overflow === 'hidden') return true
    }
    return false
  }

  // An open modal dialog (a team's panel) covers the page and makes it inert: the text, boxes and
  // targets behind it are not on screen, so only the dialog's own are measured.
  const modal = document.querySelector('dialog:modal')
  const scope = modal ?? document.body

  // Horizontal page scroll.
  const doc = document.documentElement
  if (doc.scrollWidth > doc.clientWidth + 1)
    failures.push({
      kind: 'page-scroll',
      detail: `page is ${doc.scrollWidth}px wide in a ${doc.clientWidth}px window`,
    })

  // Cut-off text.
  for (const el of scope.querySelectorAll('*')) {
    if (getComputedStyle(el).textOverflow !== 'ellipsis' || !visible(el)) continue
    if (el.scrollWidth > el.clientWidth + 1)
      failures.push({
        kind: 'cut-off',
        detail: `${describe(el)} needs ${el.scrollWidth}px, has ${el.clientWidth}px`,
      })
  }

  // Content hidden in a sideways scroll box. Only boxes marked `data-scrolls` (the brackets) may
  // scroll; a table that needs one should be made to fit instead.
  for (const el of [...(modal ? [modal] : []), ...scope.querySelectorAll('*')]) {
    const overflow = getComputedStyle(el).overflowX
    if (overflow !== 'auto' && overflow !== 'scroll') continue
    if (!visible(el) || el.hasAttribute('data-scrolls')) continue
    if (el.scrollWidth > el.clientWidth + 1)
      failures.push({
        kind: 'scroll-box',
        detail: `${describe(el)} hides ${el.scrollWidth - el.clientWidth}px behind a sideways scroll`,
      })
  }

  // Content sticking out of the page column (only the outermost element of each overflow).
  // In a dialog, the dialog is the column.
  const main = modal ?? document.querySelector('main')
  if (main) {
    const column = main.getBoundingClientRect()
    for (const el of main.querySelectorAll('*')) {
      if (!visible(el) || el.closest('svg') || clippedByAncestor(el, main)) continue
      const rect = el.getBoundingClientRect()
      const out = rect.right > column.right + 1 || rect.left < column.left - 1
      if (!out) continue
      const parent = el.parentElement?.getBoundingClientRect()
      if (parent && (parent.right > column.right + 1 || parent.left < column.left - 1)) continue
      failures.push({
        kind: 'sticks-out',
        detail: `${describe(el)} ends at ${Math.round(rect.right)}px, column ends at ${Math.round(column.right)}px`,
      })
    }
  }

  // A table wider than the box it sits in: it runs under its neighbour (e.g. the Stage page's
  // Probabilities table under the team panel at 1024 px), even when it stays inside the page column.
  for (const table of scope.querySelectorAll(modal ? 'table' : 'main table')) {
    const box = table.parentElement
    if (!box || !visible(table) || table.closest('[data-scrolls]')) continue
    // A table in a scroll or clip box is the scroll-box check's job.
    if (getComputedStyle(box).overflowX !== 'visible') continue
    const width = table.getBoundingClientRect().width
    if (width > box.clientWidth + 1)
      failures.push({
        kind: 'too-wide',
        detail: `${describe(table)} is ${Math.round(width)}px wide in a ${box.clientWidth}px box`,
      })
  }

  // Text boxes: one per text node, with the element that colours it.
  interface TextBox {
    el: Element
    /** One rect per line, so wrapped text never counts as covering its whole paragraph. */
    rect: DOMRect
  }
  const boxes: TextBox[] = []
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement
    if (!el || !(node.textContent ?? '').trim() || el.closest('svg, script, style, .sr-only'))
      continue
    if (!visible(el)) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    for (const rect of range.getClientRects()) {
      if (rect.width >= 2 && rect.height >= 2) boxes.push({ el, rect })
    }
  }

  // Text drawn over other text.
  const overlaps = new Set<string>()
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i]
    if (!a) continue
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j]
      if (!b || a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue
      const w = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left)
      const h = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top)
      // Lines of text may touch; real overlap covers a few pixels each way.
      if (w > 3 && h > 4) {
        const key = `${describe(a.el)} / ${describe(b.el)}`
        if (!overlaps.has(key)) {
          overlaps.add(key)
          failures.push({ kind: 'overlap', detail: key })
        }
      }
    }
  }

  // Contrast (WCAG AA), grouped by colour pair.
  // Any colour the browser reports (`rgb()`, `color(srgb …)` from a `color-mix`, `oklab()` from a
  // Tailwind opacity class), drawn on one canvas pixel and read back.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  const read = new Map<string, [number, number, number, number] | undefined>()
  const rgb = (value: string): [number, number, number, number] | undefined => {
    if (read.has(value)) return read.get(value)
    let color: [number, number, number, number] | undefined
    const plain = value.match(/^rgba?\(([^)]+)\)$/)?.[1]
    if (plain) {
      const [r = 0, g = 0, b = 0, a = 1] = plain
        .split(/[ ,/]+/)
        .filter(Boolean)
        .map(Number)
      color = [r, g, b, a]
    } else if (pen && CSS.supports('color', value)) {
      pen.clearRect(0, 0, 1, 1)
      pen.fillStyle = value
      pen.fillRect(0, 0, 1, 1)
      const [r = 0, g = 0, b = 0, a = 0] = pen.getImageData(0, 0, 1, 1).data
      color = [r, g, b, a / 255]
    }
    read.set(value, color)
    return color
  }
  // An element over a photo that is not its ancestor (the see-through header on the page's top
  // image) names that photo's ground colour in `data-ground`, as a banner's own section does with
  // its background colour under the image.
  // See-through layers (a chip's fill, the one-colour gradient of a hovered or selected row) are laid
  // over the first solid colour under them.
  const background = (el: Element): [number, number, number] => {
    const layers: Array<[number, number, number, number]> = []
    let solid: [number, number, number] | undefined
    for (let p: Element | null = el; p && !solid; p = p.parentElement) {
      const ground = p
        .getAttribute('data-ground')
        ?.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i)
      if (ground) {
        solid = [1, 2, 3].map((i) => Number.parseInt(ground[i] ?? '0', 16)) as [
          number,
          number,
          number,
        ]
        break
      }
      const style = getComputedStyle(p)
      const stops = style.backgroundImage.match(/^linear-gradient\((.+\)), (.+\))\)$/)
      const over = stops?.[1] && stops[1] === stops[2] ? rgb(stops[1]) : undefined
      if (over) layers.push(over)
      const c = rgb(style.backgroundColor)
      if (c && c[3] >= 0.99) solid = [c[0], c[1], c[2]]
      else if (c && c[3] > 0) layers.push(c)
    }
    const body = rgb(getComputedStyle(document.body).backgroundColor)
    const root = rgb(getComputedStyle(doc).backgroundColor)
    const base = [body, root].find((c) => c && c[3] >= 0.99)
    let result: [number, number, number] =
      solid ?? (base ? [base[0], base[1], base[2]] : [255, 255, 255])
    for (const [r, g, b, a] of layers.reverse())
      result = [
        r * a + result[0] * (1 - a),
        g * a + result[1] * (1 - a),
        b * a + result[2] * (1 - a),
      ]
    return result
  }
  const luminance = ([r, g, b]: [number, number, number]) => {
    const f = (v: number) => {
      const s = v / 255
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const hex = (c: [number, number, number]) =>
    `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
  const lowContrast = new Map<string, { ratio: number; count: number; example: string }>()
  for (const { el } of boxes) {
    const style = getComputedStyle(el)
    const fg = rgb(style.color)
    if (!fg) continue
    const bg = background(el)
    const alpha = fg[3]
    const color: [number, number, number] = [
      fg[0] * alpha + bg[0] * (1 - alpha),
      fg[1] * alpha + bg[1] * (1 - alpha),
      fg[2] * alpha + bg[2] * (1 - alpha),
    ]
    const [hi, lo] = [luminance(color), luminance(bg)].sort((x, y) => y - x) as [number, number]
    const ratio = (hi + 0.05) / (lo + 0.05)
    const size = Number.parseFloat(style.fontSize)
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
    if (ratio >= (large ? 3 : 4.5)) continue
    const key = `${hex(color)} on ${hex(bg)}`
    const entry = lowContrast.get(key)
    if (entry) entry.count++
    else lowContrast.set(key, { ratio, count: 1, example: describe(el) })
  }
  for (const [key, { ratio, count, example }] of lowContrast)
    failures.push({
      kind: 'contrast',
      detail: `${key} is ${ratio.toFixed(2)}:1 (${count} texts, e.g. ${example})`,
    })

  // Background levels (docs/core/design.md, "Background levels"): the class names the level, the
  // drawn colour gives the step. A page never sits in a panel or a box, a panel only on the page, a box
  // only in a panel, and each is lighter than what it sits on by the smallest step. The site's
  // header and footer, a dialog and a full-screen menu start a ladder of their own. A table's rows
  // repeat the level they are on (their first cell slides over the others), and so do marks up to 16 px
  // (a hollow dot). Repeats the three `LEVEL_STEP_…` numbers (a test keeps them equal).
  const stepDark = 5.5
  const stepLight = 3.4
  const stepTint = 2.5
  const markPx = 16
  const levelOf = (el: Element): 'page' | 'panel' | 'box' | 'tint' | undefined => {
    const names = [...el.classList]
    // A level given up at this width (`md:bg-transparent`) is not one, nor is a hidden element's.
    if ((rgb(getComputedStyle(el).backgroundColor)?.[3] ?? 0) < 0.99) return undefined
    if (names.some((c) => /^bg-(win|loss)-soft$|^bg-\[.*--tint-ground/.test(c))) return 'tint'
    for (const level of ['page', 'panel', 'box'] as const)
      if (names.includes(`bg-${level}`)) return level
    return undefined
  }
  const startsLadder = (el: Element) =>
    el.matches('dialog, .brand-frame') || getComputedStyle(el).position === 'fixed'
  const lightness = (c: [number, number, number]) => {
    const y = luminance(c)
    return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y
  }
  const levelIssues = new Map<string, Issue>()
  for (const el of (modal ?? document).querySelectorAll('[class*="bg-"]')) {
    const level = levelOf(el)
    if (!level || startsLadder(el) || !visible(el)) continue
    let under: Element | undefined
    for (let p = el.parentElement; p && !under; p = p.parentElement)
      if (levelOf(p) || startsLadder(p)) under = p
    const ground = under ? (levelOf(under) ?? 'page') : 'page'
    const rect = el.getBoundingClientRect()
    if (level === ground && (/^(TR|TD|TH)$/.test(el.tagName) || rect.width <= markPx)) continue
    const own = background(el)
    const base = background(under ?? doc)
    const wanted = level === 'box' ? 'panel' : 'page'
    let problem = ''
    if (level === 'page') problem = `the page's shade inside a ${ground}`
    else if (ground !== wanted)
      problem = `a ${level === 'tint' ? 'tinted panel' : level} on a ${ground}, it belongs on a ${wanted}`
    else {
      const dark = lightness(base) < 50
      const least = level === 'tint' ? stepTint : dark ? stepDark : stepLight
      const step = lightness(own) - lightness(base)
      if (step < least)
        problem = `a ${level} ${step.toFixed(1)} lighter than the ${ground} under it (at least ${least})`
    }
    if (!problem) continue
    const key = `${problem} ${el.className}`
    if (!levelIssues.has(key))
      levelIssues.set(key, {
        kind: 'level',
        detail: `${problem}: ${hex(own)} on ${hex(base)}, ${describe(el)}`,
        rect: {
          x: rect.left + scrollX,
          y: rect.top + scrollY,
          width: rect.width,
          height: rect.height,
        },
      })
  }
  failures.push(...levelIssues.values())

  // Empty gaps: two neighbours in a row pushed apart, with a wide empty run between them (the
  // record on the left, its count 300 px to the right). Each child of a box counts by its ink, what
  // is drawn: text, pictures and painted boxes (a background, a frame, a shadow), never an empty
  // stretched box. Charts (`data-chart`), where a position is a value, are left out; any other
  // deliberate gap is marked `data-spread="<reason>"` on its box and listed as a warning.
  // Repeats `SPREAD_MIN_PX`, `SPREAD_MIN_SHARE`, `SPREAD_MIN_BOX`, `UNEVEN_…` and `LINE_MAX_CHARS` (a test
  // keeps them equal).
  const spreadMinPx = 96
  const spreadMinShare = 0.25
  const spreadMinBox = 400
  const unevenMinPx = 160
  const unevenMinShare = 0.33
  const lineMaxChars = 85
  const area = modal ?? document.querySelector('main')
  interface Ink {
    l: number
    r: number
    t: number
    b: number
  }
  const join = (a: Ink | undefined, b: Ink | undefined): Ink | undefined =>
    !a
      ? b
      : !b
        ? a
        : {
            l: Math.min(a.l, b.l),
            r: Math.max(a.r, b.r),
            t: Math.min(a.t, b.t),
            b: Math.max(a.b, b.b),
          }
  const fromRect = (r: DOMRect): Ink | undefined =>
    r.width < 1 || r.height < 1 ? undefined : { l: r.left, r: r.right, t: r.top, b: r.bottom }
  const painted = (el: Element): boolean => {
    if (['IMG', 'svg', 'CANVAS', 'VIDEO', 'INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName))
      return true
    const style = getComputedStyle(el)
    const bg = rgb(style.backgroundColor)
    if ((bg && bg[3] > 0.05) || style.backgroundImage !== 'none' || style.boxShadow !== 'none')
      return true
    // A frame on three or four sides; a single rule (a row's bottom line) is not a box.
    const sides = ['top', 'right', 'bottom', 'left'].filter(
      (side) =>
        Number.parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
        style.getPropertyValue(`border-${side}-style`) !== 'none',
    )
    return sides.length >= 3
  }
  const inks = new Map<Node, Ink | undefined>()
  const ink = (node: Node): Ink | undefined => {
    if (inks.has(node)) return inks.get(node)
    let box: Ink | undefined
    if (node.nodeType === Node.TEXT_NODE) {
      if ((node.textContent ?? '').trim()) {
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const r of range.getClientRects()) box = join(box, fromRect(r))
      }
    } else if (
      node instanceof Element &&
      // A watermark (theme.css) is a faint backdrop, not a neighbour of the text over it.
      !['sr-only', 'watermark'].some((c) => node.classList.contains(c))
    ) {
      const rect = node.getBoundingClientRect()
      const shown = node.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      // A slot without a size of its own (a timeline's labels hang from one) still shows its children.
      if (shown) {
        if (rect.width >= 1 && rect.height >= 1 && painted(node)) box = fromRect(rect)
        else for (const child of node.childNodes) box = join(box, ink(child))
      }
    }
    inks.set(node, box)
    return box
  }
  const classes = (el: Element) => (el.getAttribute('class') ?? '').slice(0, 70)
  type Found = Map<string, { issue: Issue; gap: number; count: number }>
  const spreads: Found = new Map()
  const narrows: Found = new Map()
  const hollows: Found = new Map()
  const unevens: Found = new Map()
  const allowed = new Map<string, number>()
  const name = (node: Node) =>
    node instanceof Element ? describe(node) : `"${(node.textContent ?? '').trim().slice(0, 30)}"`
  /** Keeps the widest of the gaps in boxes that look the same, unless the box allows them. */
  const report = (found: Found, box: Element, gap: number, issue: Issue) => {
    const reason = box.closest('[data-spread]')?.getAttribute('data-spread')
    if (reason) {
      allowed.set(reason, (allowed.get(reason) ?? 0) + 1)
      return
    }
    const key = `${box.tagName} ${classes(box)}`
    const known = found.get(key)
    if (!known) found.set(key, { issue, gap, count: 1 })
    else {
      known.count++
      if (gap > known.gap) Object.assign(known, { issue, gap })
    }
  }
  const drawnKids = (box: Element) =>
    [...box.childNodes].flatMap((node) => {
      const drawn = ink(node)
      return drawn ? [{ node, ink: drawn }] : []
    })
  /** The part `end` of this row has a twin in another row of the same list: it is a column. */
  const inColumn = (box: Element, end: Ink): boolean => {
    const own = box.getBoundingClientRect()
    const list = box.parentElement?.parentElement?.parentElement ?? box.parentElement
    return [...(list?.querySelectorAll(box.tagName) ?? [])].some((other) => {
      const rect = other.getBoundingClientRect()
      const apart = rect.top >= own.bottom - 1 || rect.bottom <= own.top + 1
      if (!apart || Math.abs(rect.left - own.left) > 2 || Math.abs(rect.right - own.right) > 2)
        return false
      const kids = drawnKids(other)
      return kids.length > 1 && kids.some((k) => Math.abs(k.ink.r - end.r) <= 2)
    })
  }
  /** Empty height: inside a box that is taller than what it holds, or beside a taller neighbour. */
  const emptyHeight = (box: Element, kids: Array<{ node: Node; ink: Ink }>) => {
    const rect = box.getBoundingClientRect()
    const style = getComputedStyle(box)
    const big = (gap: number) => gap >= spreadMinPx && gap >= spreadMinShare * rect.height
    const inside = `in <${box.tagName.toLowerCase()} class="${classes(box)}">`
    const say = (gap: number) =>
      `${Math.round(gap)}px empty (${Math.round((gap / rect.height) * 100)}% of ${Math.round(rect.height)}px high)`
    const over = (a: Ink, b: Ink) => Math.min(a.r, b.r) > Math.max(a.l, b.l)
    const beside = (a: Ink, b: Ink) => a.r <= b.l + 1 || b.r <= a.l + 1

    // Under everything in a painted box (a card stretched to its neighbour's height).
    // Not a see-through layer over other content (the veil on an upcoming event's Predictions): what is
    // under its text is that content, not nothing.
    const alpha = rgb(style.backgroundColor)?.[3] ?? 0
    const veil = style.position === 'absolute' && alpha > 0 && alpha < 0.99
    if (box !== area && painted(box) && !veil) {
      const end = Math.max(...kids.map((k) => k.ink.b))
      const gap = rect.bottom - Number.parseFloat(style.paddingBottom) - end
      if (big(gap))
        report(hollows, box, gap, {
          kind: 'hollow',
          detail: `${say(gap)} under everything in ${describe(box)}, class="${classes(box)}"`,
          rect: { x: rect.left + scrollX, y: end + scrollY, width: rect.width, height: gap },
        })
    }
    for (const a of kids) {
      // Between two parts, one above the other, with nothing drawn between them.
      for (const b of kids) {
        const gap = b.ink.t - a.ink.b
        if (a === b || !big(gap) || !over(a.ink, b.ink)) continue
        const both = { ...a.ink, l: Math.min(a.ink.l, b.ink.l), r: Math.max(a.ink.r, b.ink.r) }
        const between = kids.some(
          (k) => k !== a && k !== b && k.ink.t < b.ink.t && k.ink.b > a.ink.b && over(k.ink, both),
        )
        if (between) continue
        report(hollows, box, gap, {
          kind: 'hollow',
          detail: `${say(gap)} between ${name(a.node)} and ${name(b.node)} ${inside}`,
          rect: { x: both.l + scrollX, y: a.ink.b + scrollY, width: both.r - both.l, height: gap },
        })
      }
      // Under a block that ends far above the one beside it. A sticky one follows the reader.
      if (a.ink.r - a.ink.l < spreadMinPx) continue
      if (a.node instanceof Element && getComputedStyle(a.node).position === 'sticky') continue
      const row = kids.filter(
        (k) =>
          k !== a &&
          beside(k.ink, a.ink) &&
          Math.min(k.ink.b, a.ink.b) - Math.max(k.ink.t, a.ink.t) > 0,
      )
      const end = Math.max(...row.map((k) => k.ink.b))
      const gap = end - a.ink.b
      if (row.length === 0 || gap < unevenMinPx || gap < unevenMinShare * rect.height) continue
      if (kids.some((k) => k.ink.t >= a.ink.b - 1 && k.ink.t < end && over(k.ink, a.ink))) continue
      report(unevens, box, gap, {
        kind: 'uneven',
        detail: `${say(gap)} under ${name(a.node)}, which ends above its neighbour ${inside}`,
        rect: {
          x: a.ink.l + scrollX,
          y: a.ink.b + scrollY,
          width: a.ink.r - a.ink.l,
          height: gap,
        },
      })
    }
  }
  for (const box of area ? [area, ...area.querySelectorAll('*')] : []) {
    if (!visible(box) || box.closest('svg, [data-chart]')) continue
    if (['TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR'].includes(box.tagName)) continue
    const kids = drawnKids(box)
    if (kids.length === 0) continue
    emptyHeight(box, kids)
    const width = box.getBoundingClientRect().width
    if (kids.length < 2) continue
    const sameRow = (a: Ink, b: Ink, share: number) =>
      Math.min(a.b, b.b) - Math.max(a.t, b.t) >= share * Math.min(a.b - a.t, b.b - b.t)
    let widest: { gap: number; a: (typeof kids)[number]; b: (typeof kids)[number] } | undefined
    for (const a of kids) {
      for (const b of kids) {
        if (a === b || b.ink.l < a.ink.r || !sameRow(a.ink, b.ink, 0.4)) continue
        const gap = b.ink.l - a.ink.r
        if (gap < spreadMinPx || gap < spreadMinShare * width) continue
        // Only neighbours: nothing else in the row is drawn between them.
        const between = kids.some(
          (k) =>
            k !== a &&
            k !== b &&
            k.ink.l < b.ink.l &&
            k.ink.r > a.ink.r &&
            (sameRow(k.ink, a.ink, 0.01) || sameRow(k.ink, b.ink, 0.01)),
        )
        if (!between && (!widest || gap > widest.gap)) widest = { gap, a, b }
      }
    }
    if (!widest) continue
    const narrow = width < spreadMinBox
    if (narrow && inColumn(box, widest.b.ink)) continue
    const top = Math.max(widest.a.ink.t, widest.b.ink.t)
    const height = Math.max(4, Math.min(widest.a.ink.b, widest.b.ink.b) - top)
    report(narrow ? narrows : spreads, box, widest.gap, {
      kind: narrow ? 'spread-narrow' : 'spread',
      detail: `${Math.round(widest.gap)}px empty (${Math.round((widest.gap / width) * 100)}% of ${Math.round(width)}px) between ${name(widest.a.node)} and ${name(widest.b.node)} in <${box.tagName.toLowerCase()} class="${classes(box)}">`,
      rect: { x: widest.a.ink.r + scrollX, y: top + scrollY, width: widest.gap, height },
    })
  }
  const listAll = (found: Found, into: Issue[]) => {
    for (const { issue, count } of found.values())
      into.push(
        count > 1
          ? { ...issue, detail: `${issue.detail} (${count} like it, widest shown)` }
          : issue,
      )
  }
  listAll(spreads, failures)
  listAll(hollows, failures)
  listAll(narrows, warnings)
  listAll(unevens, warnings)
  for (const [reason, count] of allowed)
    warnings.push({ kind: 'spread-allowed', detail: `${count}x data-spread="${reason}"` })

  // Lines too long to read: characters per line in a block of running text.
  const longLines = new Map<string, Issue>()
  for (const el of area ? area.querySelectorAll('*') : []) {
    if (!visible(el) || el.closest('svg, table, [data-chart]')) continue
    const own = [...el.childNodes].some(
      (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim(),
    )
    if (!own || getComputedStyle(el).display.startsWith('inline')) continue
    // Only blocks whose content flows as lines (no block inside).
    const blockInside = [...el.querySelectorAll('*')].some(
      (child) => !/^(inline|contents|none)/.test(getComputedStyle(child).display),
    )
    if (blockInside) continue
    const range = document.createRange()
    range.selectNodeContents(el)
    const middles = [...range.getClientRects()]
      .filter((r) => r.width >= 1 && r.height >= 1)
      .map((r) => r.top + r.height / 2)
      .sort((x, y) => x - y)
    const lineCount = middles.filter((m, i) => i === 0 || m - (middles[i - 1] ?? m) > 6).length
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
    const perLine = text.length / Math.max(1, lineCount)
    if (perLine <= lineMaxChars) continue
    const key = `${el.tagName} ${classes(el)}`
    const rect = el.getBoundingClientRect()
    if (!longLines.has(key))
      longLines.set(key, {
        kind: 'long-line',
        detail: `${Math.round(perLine)} characters a line (max ${lineMaxChars}): ${describe(el)} class="${classes(el)}"`,
        rect: {
          x: rect.left + scrollX,
          y: rect.top + scrollY,
          width: rect.width,
          height: rect.height,
        },
      })
  }
  failures.push(...longLines.values())

  // Mobile tap targets (warning): under 24 px and closer than 24 px to another target.
  if (mobile) {
    const targets = [
      ...scope.querySelectorAll('a[href], button, summary, input, select, [role="button"]'),
    ].filter((el) => visible(el) && !(el.tagName === 'A' && el.closest('p')))
    const rects = targets.map((el) => el.getBoundingClientRect())
    let crowded = 0
    let example = ''
    targets.forEach((el, i) => {
      const r = rects[i]
      if (!r || (r.width >= 24 && r.height >= 24)) return
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const near = rects.some((o, j) => {
        if (j === i || !o) return false
        const dx = Math.max(o.left - cx, 0, cx - o.right)
        const dy = Math.max(o.top - cy, 0, cy - o.bottom)
        return Math.hypot(dx, dy) < 12
      })
      if (near) {
        crowded++
        example ||= `${describe(el)} is ${Math.round(r.width)}x${Math.round(r.height)}px`
      }
    })
    if (crowded > 0)
      warnings.push({
        kind: 'tap-target',
        detail: `${crowded} targets under 24px with a neighbour closer than 12px, e.g. ${example}`,
      })
  }

  return { failures, warnings }
}
