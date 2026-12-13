import { teamLogo } from '../lib/data.ts'
import { useOpenEvent } from '../lib/event-context.ts'

const BOX = {
  /** Table rows, bracket slots and lists: next to 13-14 px text. */
  sm: 'h-4 w-5',
  /** The Swiss bracket, where the logo sits next to a short name. */
  md: 'h-5 w-6',
  /** The team panel heading. */
  lg: 'h-8 w-10',
  /** The champion on the home page and a finished event's overview. */
  xl: 'h-20 w-24',
  /** A team card on the Teams page. */
  card: 'h-8 w-8 md:h-10 md:w-10',
  /** The top three cards and a team panel's heading. */
  hero: 'h-13 w-13 md:h-16 md:w-16',
  /** The faint logo behind a team card (with `watermark`). */
  'card-mark': 'h-28 w-28 md:h-36 md:w-36',
  mark: 'h-52 w-52 md:h-64 md:w-64',
}

/**
 * A team's logo in a fixed box, so names line up whether a logo is wide, tall or missing (an empty
 * box then). Decorative: the team's name always sits next to it, so the image has no alt text.
 */
export function TeamLogo(props: {
  teamId: string
  size?: keyof typeof BOX
  className?: string
  /** On a dark band that stays dark in both themes (banners): always the dark-page version. */
  onDark?: boolean
}) {
  const { teamId, size = 'sm', className = '', onDark = false } = props
  const logo = teamLogo(teamId, useOpenEvent()?.teams)
  if (onDark && logo) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center ${BOX[size]} ${className}`}
        aria-hidden="true"
      >
        <img
          src={logo.dark ?? logo.light}
          alt=""
          loading="lazy"
          decoding="async"
          className="max-h-full max-w-full object-contain"
        />
      </span>
    )
  }
  const img = (src: string, themeClass = '') => (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      className={`max-h-full max-w-full object-contain ${themeClass}`}
    />
  )
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${BOX[size]} ${className}`}
      aria-hidden="true"
    >
      {logo && img(logo.light, logo.dark ? 'logo-light' : '')}
      {logo?.dark && img(logo.dark, 'logo-dark')}
    </span>
  )
}
