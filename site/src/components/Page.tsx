import type { ReactNode } from 'react'

/**
 * Every page's frame, so all pages share one rhythm: the same header and the same space between
 * sections. Pages never write their own `<h1>` or top-level gap (`lib/pages.test.ts` checks this).
 */
export function Page(props: {
  children: ReactNode
  /** `article` for long reading pages (Methodology). */
  as?: 'div' | 'article'
  /** Extra classes, e.g. a reading width. Never a different gap. */
  className?: string
  /** True while a simulation runs: predicted numbers pulse (theme.css). */
  rough?: boolean
}) {
  const { children, as: Tag = 'div', className = '', rough } = props
  return (
    <Tag className={`flex flex-col gap-8 ${className}`} data-rough={rough || undefined}>
      {children}
    </Tag>
  )
}

const TITLE = {
  page: 'text-5xl leading-none tracking-tight',
  large: 'text-[40px] uppercase leading-[0.95] sm:text-[52px]',
  section: 'text-2xl uppercase leading-none tracking-[0.02em] lg:text-[26px]',
}

/**
 * The page title block: an optional small label above, the title, one line or short paragraph
 * under it, then page-level extras (freshness bar, legend, errors) a little further down.
 */
export function PageHeader(props: {
  title: ReactNode
  /** Small label above the title (the organizer on the overview). */
  kicker?: ReactNode
  /** Dates and status, or a short description. */
  subtitle?: ReactNode
  /** A small uppercase tag under the subtitle (e.g. "Soon", "Planned"). */
  tag?: ReactNode
  children?: ReactNode
  /**
   * The stage and playoff pages (canvas `EvStage`): an upper-case title with the status at the right
   * end, under it on a phone.
   */
  aside?: ReactNode
  /**
   * `section`: the smaller upper-case title of an event's tool pages (canvas `EvMarket`). `large`:
   * the upper-case title of the stage pages and the Pick'Em banner; the default with an `aside`.
   */
  size?: 'section' | 'large'
}) {
  const { title, kicker, subtitle, tag, children, aside } = props
  const size = props.size ?? (aside ? 'large' : undefined)
  const heading = (
    <div className="flex flex-col gap-2">
      {kicker && (
        <p className="font-display text-xs font-semibold uppercase tracking-wider text-ink-3">
          {kicker}
        </p>
      )}
      <h1 className={`font-display font-bold ${size ? 'brand-tick' : ''} ${TITLE[size ?? 'page']}`}>
        {title}
      </h1>
      {subtitle && <p className="num max-w-prose text-sm text-ink-2">{subtitle}</p>}
      {tag && <p className="text-xs uppercase tracking-wider text-ink-3">{tag}</p>}
    </div>
  )
  return (
    <header className="flex flex-col gap-4">
      {aside ? (
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
          {heading}
          {aside}
        </div>
      ) : (
        heading
      )}
      {children}
    </header>
  )
}

/**
 * A section's heading row (A2): an upper-case condensed title, with a short note or link at the
 * right end that wraps under it on a phone.
 */
export function SectionHeader(props: { title: ReactNode; aside?: ReactNode; id?: string }) {
  const { title, aside, id } = props
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2
        id={id}
        className="brand-tick font-display text-2xl font-bold uppercase tracking-[0.02em] lg:text-[26px]"
      >
        {title}
      </h2>
      {aside && <p className="num text-[13px] text-ink-3">{aside}</p>}
    </div>
  )
}
