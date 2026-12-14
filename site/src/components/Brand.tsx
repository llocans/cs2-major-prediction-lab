import { useId } from 'react'
import { useVariant } from '../lib/variants.ts'

/**
 * The site's brand (review round 3, step 1b; options in `lib/variants.ts`, "brand"):
 * - a Arena: the % sight mark in the frame's ink; an empty arena under its light truss behind the
 *   header, the footer and the site-wide banners, with broadcast scan lines over it.
 * - b Sight: the same mark lit like an LED board; an LED wall's glow behind the header, the footer
 *   and the site-wide banners; the name set huge in the footer, the mark drawn in pixels.
 * - c On the record: the mark inside a stamped seal ("saved before the round, scored after"), on
 *   printed paper grain; no photo of its own.
 * Images follow docs/art.md (no logos, text or people; prompt and seed recorded there).
 */
export type Brand = 'a' | 'b' | 'c'

export const useBrand = (): Brand => useVariant('brand')

/** The brand image of the frame (header, footer, site-wide banners), per brand; c has none. */
export const BRAND_ART: Record<Brand, { file: string; head: string; banner: string } | undefined> =
  {
    a: { file: 'brand-arena.webp', head: '50% 6%', banner: '50% 30%' },
    b: { file: 'brand-led.webp', head: '50% 44%', banner: '50% 42%' },
    c: undefined,
  }

/*
 * The mark: a percent sign whose upper ring is a sight (a ring with a crosshair gap inside it) and
 * whose lower dot is the hit. The odds (%) aimed (the sight): what the site is, in one glyph.
 * Drawn on a 32-unit square; the pixel version below samples the same shapes.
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

/*
 * The pixel version, drawn by hand on an 11 by 11 grid the way an LED board sets a glyph: the sight
 * (a ring with its centre lit), the slash, the hit (a solid disc). `#` is lit.
 */
const PIXEL_ROWS = [
  '.###......#',
  '#...#....#.',
  '#.#.#...#..',
  '#...#..#...',
  '.###..#....',
  '.....#.....',
  '....#..###.',
  '...#..#####',
  '..#...#####',
  '.#....#####',
  '#......###.',
]
const GRID = PIXEL_ROWS.length
const PIXELS = PIXEL_ROWS.flatMap((line, row) =>
  [...line].map((cell, col) => ({ col, row, on: cell === '#' })),
)

/** The mark as an LED board shows it: lit and unlit pixels (brand b). */
export function PixelMark({ size = 96, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${GRID} ${GRID}`}
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {PIXELS.map((p) => (
        <circle
          key={`${p.col}-${p.row}`}
          cx={p.col + 0.5}
          cy={p.row + 0.5}
          r={0.4}
          className={p.on ? 'fill-current' : 'fill-current opacity-[0.12]'}
        />
      ))}
    </svg>
  )
}

/**
 * Brand c's seal: two rings with "Saved before the round · scored after" around the mark, inked
 * unevenly like a rubber stamp. `small`: the header's version, without the words (too small to read).
 */
export function Seal({
  size = 132,
  small = false,
  className = '',
}: {
  size?: number
  small?: boolean
  className?: string
}) {
  const id = useId().replace(/:/g, '')
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <path id={`${id}-ring`} d="M50 50m-36 0a36 36 0 1 1 72 0a36 36 0 1 1 -72 0" />
        {!small && (
          <filter id={`${id}-ink`} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
            <feColorMatrix
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.45"
              result="speckle"
            />
            <feComposite in="SourceGraphic" in2="speckle" operator="in" result="worn" />
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="1" seed="3" />
            <feDisplacementMap in="worn" scale="1.6" />
          </filter>
        )}
      </defs>
      <g filter={small ? undefined : `url(#${id}-ink)`} fill="currentColor" stroke="currentColor">
        <circle cx="50" cy="50" r={small ? 45 : 47} fill="none" strokeWidth={small ? 6 : 2.6} />
        {!small && <circle cx="50" cy="50" r="29" fill="none" strokeWidth="1.4" />}
        {!small && (
          <text className="font-display" fontSize="10.4" fontWeight="700" stroke="none">
            <textPath href={`#${id}-ring`} startOffset="0" textLength="224" lengthAdjust="spacing">
              SAVED BEFORE THE ROUND · SCORED AFTER ·
            </textPath>
          </text>
        )}
        <g
          transform={small ? 'translate(19 19) scale(1.94)' : 'translate(32 32) scale(1.125)'}
          strokeLinecap="square"
        >
          <circle cx={RING.x} cy={RING.y} r={RING.r} fill="none" strokeWidth={RING.w} />
          {TICKS.map(([x1, y1, x2, y2]) => (
            <line key={`${x1}-${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={1.8} />
          ))}
          <line x1={SLASH.x1} y1={SLASH.y1} x2={SLASH.x2} y2={SLASH.y2} strokeWidth={SLASH.w} />
          <circle cx={DOT.x} cy={DOT.y} r={DOT.r} stroke="none" />
        </g>
      </g>
    </svg>
  )
}

/**
 * The site's name as one unit: the brand's mark, then "CS2" over "PREDICTION LAB" (header B's
 * one-unit wordmark). `compact`: the phone bar, the phone menu and the footer.
 */
export function Wordmark({ compact = false }: { compact?: boolean }) {
  const brand = useBrand()
  const mark =
    brand === 'c' ? (
      <Seal size={compact ? 30 : 36} small />
    ) : (
      <SightMark size={compact ? 30 : 36} className={brand === 'b' ? 'led-glow' : ''} />
    )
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

/** The brand image behind a dark frame (header, footer), with brand a's scan lines. */
export function BrandBand({ place }: { place: 'head' | 'foot' }) {
  const brand = useBrand()
  const art = BRAND_ART[brand]
  if (!art) return <div className="print-grain pointer-events-none absolute inset-0" />
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <img
        src={`art/${art.file}`}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: place === 'head' ? art.head : '50% 70%' }}
      />
      <div className={`absolute inset-0 band-layer-${place}`} />
      {brand === 'a' && <div className="scan absolute inset-0" />}
    </div>
  )
}
