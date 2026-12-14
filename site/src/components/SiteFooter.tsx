import { LogoMark } from './LogoMark.tsx'

const LINKS = [
  { label: 'All events', href: '#/events' },
  { label: 'Teams', href: '#/teams' },
  { label: 'Track record', href: '#/track-record' },
  { label: 'Methodology', href: '#/methodology' },
]

/** The footer on every page (canvas `NavFooter`): sources and a column of links. */
export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-rule">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-start gap-x-16 gap-y-6 px-4 pt-7 pb-9 sm:px-8">
        <div className="min-w-0 flex-[1_1_420px]">
          <a href="#/" className="inline-flex min-h-11 items-center gap-2.5 lg:min-h-0">
            <LogoMark />
            <span className="font-display text-base font-bold uppercase tracking-[0.06em]">
              CS2 Prediction Lab
            </span>
          </a>
          <p className="mt-3 max-w-[640px] text-[13px] leading-relaxed text-ink-3">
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
