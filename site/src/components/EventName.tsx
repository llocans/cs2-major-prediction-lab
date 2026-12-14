import { nameLines } from '../lib/event-name.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { useVariant } from '../lib/variants.ts'

const SIZE = {
  hero: { main: 'text-[44px] lg:text-[84px]', small: 'text-lg lg:text-[28px]' },
  banner: { main: 'text-4xl lg:text-[56px]', small: 'text-base lg:text-[22px]' },
  card: { main: 'text-[28px]', small: 'text-sm' },
} as const

/**
 * An event's name as a heading on a dark banner (options in `lib/variants.ts`, "name"): the place
 * big under a small series line, the series over the place in two big lines, or one line.
 */
export function EventName(props: {
  event: EventSummary
  size: keyof typeof SIZE
  as?: 'h1' | 'h2' | 'h3' | 'p'
  className?: string
}) {
  const { event, size, as: Tag = 'h1', className = '' } = props
  const variant = useVariant('name')
  const { series, edition } = nameLines(event.name, event.location.city)
  const base = `font-display font-bold uppercase leading-[0.92] ${className}`
  if (variant === 'c' || !series) {
    return <Tag className={`${base} ${SIZE[size].main}`}>{event.name}</Tag>
  }
  if (variant === 'a') {
    return (
      <Tag className={base}>
        <span
          className={`mb-1 block font-semibold tracking-[0.14em] text-banner-ink-2 lg:mb-2 ${SIZE[size].small}`}
        >
          {series}
        </span>{' '}
        <span className={`block ${SIZE[size].main}`}>{edition}</span>
      </Tag>
    )
  }
  return (
    <Tag className={`${base} ${SIZE[size].main}`}>
      <span className="block">{series}</span>{' '}
      <span className="block text-banner-ink-3">{edition}</span>
    </Tag>
  )
}
