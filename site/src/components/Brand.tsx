/**
 * The site's brand (review round 3, picked: brand A "Arena"): the % sight mark, and an empty arena
 * under its lighting truss behind the header, the footer and the site-wide banners, with broadcast
 * scan lines over the banners. The header and the footer are dark in both themes (theme.css,
 * `.brand-frame`). The image follows docs/art.md (no logos, text or people; prompt and seed there).
 * On a page with a top image the header has no photo of its own and sits on that image (App.tsx,
 * theme.css "over"): one photo per page, no seam.
 */
export const BRAND_ART = {
  file: 'brand-arena.webp',
  /** Where the lit spotlights sit: the header's own crop, on a page without a top image. */
  lights: '50% 21%',
  banner: '50% 30%',
}

/*
 * The mark: a percent sign whose upper ring is a sight (a ring with a crosshair gap inside it) and
 * whose lower dot is the hit. The odds (%) aimed (the sight): what the site is, in one glyph.
 * Drawn on a 32-unit square.
 */
const RING = { x: 10, y: 10, r: 6, w: 2.6 }
const DOT = { x: 22.5, y: 22.5, r: 5.2 }
const SLASH = { x1: 25.5, y1: 3.5, x2: 6.5, y2: 28.5, w: 3 }
const TICKS = [
  [10, 4, 10, 7.6],
  [10, 12.4, 10, 16],
  [4, 10, 7.6, 10],
  [12.4, 10, 16, 10],
] as const

export function SightMark({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      fill="currentColor"
      stroke="currentColor"
    >
      <circle cx={RING.x} cy={RING.y} r={RING.r} fill="none" strokeWidth={RING.w} />
      {TICKS.map(([x1, y1, x2, y2]) => (
        <line key={`${x1}-${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={1.8} />
      ))}
      <line
        x1={SLASH.x1}
        y1={SLASH.y1}
        x2={SLASH.x2}
        y2={SLASH.y2}
        strokeWidth={SLASH.w}
        strokeLinecap="square"
      />
      <circle cx={DOT.x} cy={DOT.y} r={DOT.r} stroke="none" />
    </svg>
  )
}

/**
 * The site's name as one unit: the brand's mark, then "CS2" over "PREDICTION LAB" (header B's
 * one-unit wordmark). `compact`: the phone bar, the phone menu and the footer.
 */
export function Wordmark({ compact = false }: { compact?: boolean }) {
  const mark = <SightMark size={compact ? 30 : 36} />
  return (
    <span className={`inline-flex items-center ${compact ? 'gap-2' : 'gap-2.5'}`}>
      {mark}
      <span className="flex flex-col">
        <span
          className={`font-display font-extrabold leading-none tracking-[0.16em] ${compact ? 'text-[11px]' : 'text-xs'}`}
        >
          CS2
        </span>
        <span
          className={`mt-[3px] whitespace-nowrap font-display font-extrabold uppercase leading-none tracking-[0.03em] ${compact ? 'text-[17px]' : 'text-[20px]'}`}
        >
          Prediction Lab
        </span>
      </span>
    </span>
  )
}

/**
 * The brand image behind the dark frame. The footer shows the arena's seats under scan lines. The
 * header shows the lit spotlights out of focus, so the bar reads as light rather than steel; it is
 * hidden where the header sits on the page's own top image (theme.css, "over").
 */
export function BrandBand({ place }: { place: 'head' | 'foot' }) {
  const head = place === 'head'
  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${head ? 'head-band' : ''}`}
      aria-hidden="true"
    >
      <img
        src={`art/${BRAND_ART.file}`}
        alt=""
        className={`absolute inset-0 h-full w-full object-cover ${head ? 'head-lights' : ''}`}
        style={{ objectPosition: head ? BRAND_ART.lights : '50% 70%' }}
      />
      <div className={`absolute inset-0 ${head ? 'band-layer-head' : 'band-layer-foot'}`} />
      {!head && <div className="scan absolute inset-0" />}
    </div>
  )
}
