import { BrandBand, Wordmark } from './Brand.tsx'

const LINKS = [
  { label: 'All events', href: '#/events' },
  { label: 'Teams', href: '#/teams' },
  { label: 'Track record', href: '#/track-record' },
  { label: 'Methodology', href: '#/methodology' },
]

/**
 * The footer on every page (canvas `NavFooter`): sources and a column of links, on the brand's dark
 * frame with the arena's seats behind it (`components/Brand.tsx`).
 */
export function SiteFooter() {
  return (
    <footer className="brand-frame relative mt-12 overflow-hidden border-t border-rule bg-paper text-ink">
      <BrandBand place="foot" />
      <div className="relative mx-auto flex max-w-[1400px] flex-wrap items-start gap-x-16 gap-y-6 px-4 pt-7 pb-9 sm:px-8">
        <div className="min-w-0 flex-[1_1_420px]">
          <a
            href="#/"
            aria-label="CS2 Prediction Lab, home"
            className="mb-3 inline-flex min-h-11 items-center lg:min-h-0"
          >
            <Wordmark compact />
          </a>
          <div className="flex flex-col gap-1 text-[13px] leading-relaxed text-ink-3">
            <p>Model predictions, not betting advice. Team logos belong to their teams.</p>
            <p>
              Data:{' '}
              <a href="https://liquipedia.net/counterstrike/" className="underline hover:text-ink">
                Liquipedia
              </a>{' '}
              (
              <a
                href="https://creativecommons.org/licenses/by-sa/3.0/"
                className="underline hover:text-ink"
              >
                CC-BY-SA 3.0
              </a>
              ), Valve Regional Standings.
            </p>
          </div>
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
