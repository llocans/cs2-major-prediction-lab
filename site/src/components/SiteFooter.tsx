import { BrandBand, PixelMark, Seal, useBrand, Wordmark } from './Brand.tsx'

const LINKS = [
  { label: 'All events', href: '#/events' },
  { label: 'Teams', href: '#/teams' },
  { label: 'Track record', href: '#/track-record' },
  { label: 'Methodology', href: '#/methodology' },
]

/**
 * The footer on every page (canvas `NavFooter`): sources and a column of links, on the brand's frame
 * (`components/Brand.tsx`). Brand b sets the name huge above it; brand c stamps its seal beside it.
 */
export function SiteFooter() {
  const brand = useBrand()
  return (
    <footer className="brand-frame relative mt-12 overflow-hidden border-t border-rule bg-paper text-ink">
      <BrandBand place="foot" />
      {brand === 'b' && (
        <div className="relative mx-auto flex max-w-[1400px] items-center gap-[2.5vw] px-4 pt-10 pb-4 sm:px-8 lg:pt-14 lg:pb-6">
          <PixelMark size={120} className="led-glow h-auto w-[14vw] max-w-[150px]" />
          <p
            aria-hidden="true"
            className="min-w-0 font-display text-[13vw] font-extrabold uppercase leading-[0.8] tracking-[-0.01em] 2xl:text-[190px]"
          >
            Prediction Lab
          </p>
        </div>
      )}
      <div className="relative mx-auto flex max-w-[1400px] flex-wrap items-start gap-x-16 gap-y-6 px-4 pt-7 pb-9 sm:px-8">
        {brand === 'c' && <Seal size={128} className="-rotate-[8deg] text-ink-2" />}
        <div className="min-w-0 flex-[1_1_420px]">
          {brand !== 'b' && (
            <a
              href="#/"
              aria-label="CS2 Prediction Lab, home"
              className="mb-3 inline-flex min-h-11 items-center lg:min-h-0"
            >
              <Wordmark compact />
            </a>
          )}
          <p className="max-w-[640px] text-[13px] leading-relaxed text-ink-3">
            Predictions are model output, not advice. Data: Valve Regional Standings, Liquipedia
            (CC-BY-SA 3.0). Team logos are trademarks of their teams.
          </p>
        </div>
        <nav
          aria-label="Footer"
          className="grid grid-cols-[repeat(2,minmax(140px,auto))] gap-x-10 gap-y-0 text-sm lg:gap-y-1.5"
        >
          <p className="col-span-full mb-1 text-xs uppercase tracking-wider text-ink-4">Pages</p>
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="py-1 text-ink-2 hover:text-ink max-lg:inline-flex max-lg:min-h-11 max-lg:items-center"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  )
}
