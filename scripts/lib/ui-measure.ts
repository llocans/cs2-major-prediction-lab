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
    | 'long-line'
    | string
  detail: string
  /** Where on the page (document coordinates), for issues the audit draws on a screenshot. */
  rect?: { x: number; y: number; width: number; height: number }
}

/**
 * Two neighbours in a row may sit this far apart at most: a gap counts when it is at least
 * `SPREAD_MIN_PX` wide and at least `SPREAD_MIN_SHARE` of the box they sit in, in a box at least
 * `SPREAD_MIN_BOX` wide (narrower boxes are cards and table rows, where a number at the row's end
 * is a column: a bracket's score, a list's %). docs/core/design.md, "Space". Repeated inside
 * `measure`, which cannot see outside variables; a test keeps them equal.
 */
export const SPREAD_MIN_PX = 96
export const SPREAD_MIN_SHARE = 0.25
export const SPREAD_MIN_BOX = 400
/** Longest readable line, in characters (docs/core/design.md, "Space"). */
export const LINE_MAX_CHARS = 85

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
  // Chromium reports a `color-mix(in srgb, …)` as `color(srgb r g b / a)`, channels 0-1.
  const rgb = (value: string): [number, number, number, number] | undefined => {
    const mixed = value.match(/color\(srgb ([^)]+)\)/)
    if (mixed?.[1]) {
      const [r = 0, g = 0, b = 0, a = 1] = mixed[1].split(/[ /]+/).filter(Boolean).map(Number)
      return [r * 255, g * 255, b * 255, a]
    }
    const m = value.match(/rgba?\(([^)]+)\)/)
    if (!m?.[1]) return undefined
    const [r = 0, g = 0, b = 0, a = 1] = m[1]
      .split(/[ ,/]+/)
      .filter(Boolean)
      .map(Number)
    return [r, g, b, a]
  }
  // An element over a photo that is not its ancestor (the see-through header on the page's top
  // image) names that photo's ground colour in `data-ground`, as a banner's own section does with
  // its background colour under the image.
  const background = (el: Element): [number, number, number] => {
    for (let p: Element | null = el; p; p = p.parentElement) {
      const ground = p
        .getAttribute('data-ground')
        ?.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i)
      if (ground)
        return [1, 2, 3].map((i) => Number.parseInt(ground[i] ?? '0', 16)) as [
          number,
          number,
          number,
        ]
      const c = rgb(getComputedStyle(p).backgroundColor)
      if (c && c[3] > 0.5) return [c[0], c[1], c[2]]
    }
    const body = rgb(getComputedStyle(document.body).backgroundColor)
    return body ? [body[0], body[1], body[2]] : [255, 255, 255]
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

  // Empty gaps: two neighbours in a row pushed apart, with a wide empty run between them (the
  // record on the left, its count 300 px to the right). Each child of a box counts by its ink, what
  // is drawn: text, pictures and painted boxes (a background, a frame, a shadow), never an empty
  // stretched box. Charts (`data-chart`), where a position is a value, are left out; any other
  // deliberate gap is marked `data-spread="<reason>"` on its box and listed as a warning.
  // Repeats `SPREAD_MIN_PX`, `SPREAD_MIN_SHARE`, `SPREAD_MIN_BOX` and `LINE_MAX_CHARS` (a test
  // keeps them equal).
  const spreadMinPx = 96
  const spreadMinShare = 0.25
  const spreadMinBox = 400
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
    } else if (node instanceof Element && !node.classList.contains('sr-only')) {
      const rect = node.getBoundingClientRect()
      const shown = node.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      if (shown && rect.width >= 1 && rect.height >= 1) {
        if (painted(node)) box = fromRect(rect)
        else for (const child of node.childNodes) box = join(box, ink(child))
      }
    }
    inks.set(node, box)
    return box
  }
  const classes = (el: Element) => (el.getAttribute('class') ?? '').slice(0, 70)
  const spreads = new Map<string, { issue: Issue; gap: number; count: number }>()
  const allowed = new Map<string, number>()
  for (const box of area ? [area, ...area.querySelectorAll('*')] : []) {
    if (!visible(box) || box.closest('svg, [data-chart]')) continue
    if (['TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR'].includes(box.tagName)) continue
    const kids = [...box.childNodes].flatMap((node) => {
      const drawn = ink(node)
      return drawn ? [{ node, ink: drawn }] : []
    })
    const width = box.getBoundingClientRect().width
    if (kids.length < 2 || width < spreadMinBox) continue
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
    const reason = box.closest('[data-spread]')?.getAttribute('data-spread')
    if (reason) {
      allowed.set(reason, (allowed.get(reason) ?? 0) + 1)
      continue
    }
    const name = (node: Node) =>
      node instanceof Element ? describe(node) : `"${(node.textContent ?? '').trim().slice(0, 30)}"`
    const key = `${box.tagName} ${classes(box)}`
    const known = spreads.get(key)
    const top = Math.max(widest.a.ink.t, widest.b.ink.t)
    const height = Math.max(4, Math.min(widest.a.ink.b, widest.b.ink.b) - top)
    const issue: Issue = {
      kind: 'spread',
      detail: `${Math.round(widest.gap)}px empty (${Math.round((widest.gap / width) * 100)}% of ${Math.round(width)}px) between ${name(widest.a.node)} and ${name(widest.b.node)} in <${box.tagName.toLowerCase()} class="${classes(box)}">`,
      rect: { x: widest.a.ink.r + scrollX, y: top + scrollY, width: widest.gap, height },
    }
    if (!known) spreads.set(key, { issue, gap: widest.gap, count: 1 })
    else {
      known.count++
      if (widest.gap > known.gap) Object.assign(known, { issue, gap: widest.gap })
    }
  }
  for (const { issue, count } of spreads.values())
    failures.push(
      count > 1 ? { ...issue, detail: `${issue.detail} (${count} like it, widest shown)` } : issue,
    )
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
