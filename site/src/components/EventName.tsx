import type { CSSProperties } from 'react'
import { nameLines } from '../lib/event-name.ts'
import type { EventSummary } from '../lib/event-summary.ts'

/** The series line, then the smaller edition line, per place (review round 2, event name B). */
const SIZE = {
  hero: { series: 'text-[48px] lg:text-[84px]', edition: 'text-[28px] lg:text-[48px]' },
  banner: { series: 'text-[40px] lg:text-[60px]', edition: 'text-2xl lg:text-[34px]' },
  card: { series: 'text-[30px]', edition: 'text-lg' },
  tile: { series: 'text-[26px]', edition: 'text-base' },
} as const

/**
 * An event's name as a heading on a dark banner or card: the series big and white ("PGL MAJOR"),
 * the edition under it, smaller and in the palette's colour ("SINGAPORE 2026"; theme.css,
 * `.edition`). A name without a series is one line.
 */
export function EventName(props: {
  event: EventSummary
  size: keyof typeof SIZE
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span'
  className?: string
}) {
  const { event, size, as: Tag = 'h1', className = '' } = props
  const { series, edition } = nameLines(event.name, event.location.city)
  const base = `font-display font-bold uppercase leading-[0.92] text-banner-ink ${className}`
  const style = { '--event': event.look.colour } as CSSProperties
  if (!series) {
    return <Tag className={`${base} ${SIZE[size].series}`}>{event.name}</Tag>
  }
  return (
    <Tag className={base} style={style}>
      <span className={`block ${SIZE[size].series}`}>{series}</span>{' '}
      <span
        className={`edition mt-0.5 block font-semibold tracking-[0.04em] ${SIZE[size].edition}`}
      >
        {edition}
      </span>
    </Tag>
  )
}
