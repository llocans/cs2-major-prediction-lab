import { useId } from 'react'
import { Page, PageHeader } from '../components/Page.tsx'
import { plainBanner } from '../lib/event-list.ts'

/**
 * Pick'Em while it is rebuilt (canvas `EvPickem`; roadmap, "Fix the Pick'Em page"): only the tag
 * and the heading between warning-tape stripes, over the event's art. Dark in both themes, like
 * every banner.
 */
export function PickemPage({ look }: { look: { colour: string; banner?: string | undefined } }) {
  const image = look.banner ? `art/${look.banner}` : undefined
  return (
    <Page>
      <section
        aria-label="Pick'Em"
        className="relative overflow-hidden rounded-md border border-rule-2 bg-banner text-banner-ink"
        style={{ backgroundColor: image ? undefined : plainBanner(look.colour) }}
      >
        {image && (
          <>
            <img
              src={image}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: '50% 80%' }}
            />
            <div className="banner-layer absolute inset-0" />
            <div className="grain absolute inset-0" />
          </>
        )}
        <Tape />
        <div className="relative px-5 py-10 sm:px-12 sm:pt-12 sm:pb-[52px]">
          <PageHeader title="Pick'Em is being rebuilt" size="large">
            <p className="-order-1 w-fit rounded-sm border border-banner-accent px-[9px] py-[3px] font-display text-[13px] font-bold uppercase tracking-[0.14em] text-banner-accent">
              Work in progress
            </p>
          </PageHeader>
        </div>
        <Tape />
      </section>
    </Page>
  )
}

/** One strip of warning tape: an SVG pattern, so it is not a gradient (design.md). */
function Tape() {
  const id = useId()
  return (
    <svg className="relative block h-2.5 w-full text-banner-accent" aria-hidden="true">
      <pattern
        id={id}
        width="28"
        height="28"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="14" height="28" fill="currentColor" fillOpacity="0.55" />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}
