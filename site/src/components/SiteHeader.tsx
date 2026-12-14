import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { eventSummaries } from '../lib/data.ts'
import type { Route } from '../lib/router.ts'
import { useVariant } from '../lib/variants.ts'
import { EventRows } from './EventRows.tsx'
import { LogoMark } from './LogoMark.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'

export const MAIN_PAGES: Array<{ label: string; href: string; active: (r: Route) => boolean }> = [
  {
    label: 'Events',
    href: '#/events',
    active: (r) => r.page === 'events' || r.page === 'event',
  },
  { label: 'Teams', href: '#/teams', active: (r) => r.page === 'teams' },
  { label: 'Track record', href: '#/track-record', active: (r) => r.page === 'track-record' },
  { label: 'Methodology', href: '#/methodology', active: (r) => r.page === 'methodology' },
]

/**
 * Closes a popup on Esc, a click outside `ref`, a click on a link inside it (also one to the page
 * already open, which changes no address) or a change of page.
 */
function useDismiss(
  open: boolean,
  close: (how: 'escape' | 'other') => void,
  ref: React.RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close('escape')
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close('other')
    }
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element).closest('a[href]')) close('other')
    }
    const onHash = () => close('other')
    const box = ref.current
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onDown)
    window.addEventListener('hashchange', onHash)
    box?.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('hashchange', onHash)
      box?.removeEventListener('click', onClick)
    }
  }, [open, close, ref])
}

/**
 * The site's name as one unit (options in `lib/variants.ts`, "logo"): the mark, "CS2" and
 * "PREDICTION LAB" stacked in one brand-coloured block, or the same lockup with only the mark and
 * "CS2" in the brand colour. `compact`: the phone bar, the phone menu and the footer.
 */
export function Wordmark({ compact = false }: { compact?: boolean }) {
  const variant = useVariant('logo')
  const lines = (
    <span className="flex flex-col">
      <span
        className={`font-display font-extrabold leading-none tracking-[0.16em] ${compact ? 'text-[11px]' : 'text-xs'} ${variant === 'a' ? '' : 'text-brand'}`}
      >
        CS2
      </span>
      <span
        className={`mt-[3px] whitespace-nowrap font-display font-extrabold uppercase leading-none tracking-[0.03em] ${compact ? 'text-[17px]' : 'text-[20px]'}`}
      >
        Prediction Lab
      </span>
    </span>
  )
  if (variant === 'a') {
    return (
      <span
        className={`inline-flex items-center rounded-sm bg-brand text-brand-on ${compact ? 'h-10 gap-2 px-2.5' : 'h-11 gap-2.5 px-3'}`}
      >
        <LogoMark size={compact ? 20 : 22} className="stroke-brand-on" />
        {lines}
      </span>
    )
  }
  return (
    <span className={`inline-flex items-center ${compact ? 'gap-2' : 'gap-2.5'}`}>
      <LogoMark size={compact ? 24 : 28} className="stroke-brand" />
      {lines}
    </span>
  )
}

function MenuButton(props: {
  open: boolean
  onOpen: () => void
  button: React.Ref<HTMLButtonElement>
}) {
  return (
    <button
      ref={props.button}
      type="button"
      onClick={props.onOpen}
      aria-label="Menu"
      aria-expanded={props.open}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-rule-2 text-ink lg:hidden"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <path d="M2 4h14M2 9h14M2 14h14" />
      </svg>
    </button>
  )
}

/**
 * The header on every page (canvas `NavSwitcher`, `PhMenu`): the site's name, the four main pages,
 * the event switcher and the theme button; below 1024 px the name, the theme button and a menu
 * button. The name at the left, the pages as tabs on the bar (review round 2, header B).
 */
export function SiteHeader(props: { route: Route; openEventId?: string; switcherEventId: string }) {
  const { route, openEventId, switcherEventId } = props
  const [menu, setMenu] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const closeMenu = useCallback(() => {
    setMenu(false)
    menuButton.current?.focus()
  }, [])
  const home = (
    <a
      href="#/"
      aria-label="CS2 Prediction Lab, home"
      className="flex min-h-11 min-w-0 flex-1 items-center lg:min-h-0 lg:flex-none"
    >
      <span className="lg:hidden">
        <Wordmark compact />
      </span>
      <span className="hidden lg:block">
        <Wordmark />
      </span>
    </a>
  )
  const switcher = (
    <div className="hidden lg:block">
      <EventSwitcher openEventId={openEventId} buttonEventId={switcherEventId} />
    </div>
  )
  const tail = (
    <>
      <ThemeToggle />
      <MenuButton open={menu} onOpen={() => setMenu(true)} button={menuButton} />
    </>
  )
  const phoneMenu = menu && (
    <PhoneMenu route={route} openEventId={openEventId} onClose={closeMenu} />
  )
  return (
    <header className="relative z-30 border-t-[3px] border-b border-t-[color:var(--head-line)] border-b-rule bg-head">
      <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-2 sm:px-8 lg:h-[68px] lg:items-stretch lg:gap-8 lg:py-0">
        <div className="flex min-w-0 flex-1 items-center lg:flex-none">{home}</div>
        <nav aria-label="Main" className="hidden items-stretch gap-7 lg:flex">
          {MAIN_PAGES.map((page) => (
            <a
              key={page.href}
              href={page.href}
              aria-current={page.active(route) ? 'page' : undefined}
              className={`-mb-px flex items-center border-b-2 font-display text-[15px] font-semibold uppercase tracking-[0.08em] ${page.active(route) ? 'border-ink text-ink' : 'border-transparent text-ink-3 hover:text-ink'}`}
            >
              {page.label}
            </a>
          ))}
        </nav>
        <div className="hidden flex-1 lg:block" />
        <div className="flex items-center gap-3 lg:gap-4">
          {switcher}
          {tail}
        </div>
      </div>
      {phoneMenu}
    </header>
  )
}

/** The event switcher (canvas `NavSwitcher`): a button with the open event's name and a list. */
function EventSwitcher(props: { openEventId?: string; buttonEventId: string }) {
  const { openEventId, buttonEventId } = props
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  // Esc puts the keyboard back on the button, so it does not lose its place.
  const close = useCallback((how: 'escape' | 'other') => {
    setOpen(false)
    if (how === 'escape') button.current?.focus()
  }, [])
  useDismiss(open, close, box)
  const shown = eventSummaries.find((e) => e.id === buttonEventId)
  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-11 max-w-[260px] items-center gap-2.5 rounded-sm border px-3.5 text-sm font-medium ${open ? 'border-ink bg-paper-3' : 'border-rule-2'}`}
      >
        {shown?.status === 'live' && (
          <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-live" aria-hidden="true" />
        )}
        <span className="truncate">{shown?.name ?? 'Events'}</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          aria-hidden="true"
          fill="none"
          className={`shrink-0 stroke-ink-3 ${open ? '' : 'rotate-180'}`}
          strokeWidth="1.6"
        >
          <path d="M2 8l4-4 4 4" />
        </svg>
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute top-full right-0 z-40 mt-2 w-[420px] rounded-lg border border-rule-2 bg-paper-2 px-2 pt-1.5 pb-2.5"
        >
          <EventRows events={eventSummaries} openEventId={openEventId} />
          <div className="mt-2 flex items-center justify-between border-t border-rule px-4 pt-3">
            <a
              href="#/events"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-2"
            >
              All events →
            </a>
          </div>
        </div>
      )}
    </div>
  )
}

/** The phone menu (canvas `PhMenu`): the main pages as large rows, then every event. */
function PhoneMenu(props: { route: Route; openEventId?: string; onClose: () => void }) {
  const { route, openEventId, onClose } = props
  const box = useRef<HTMLDivElement>(null)
  const first = useRef<HTMLAnchorElement>(null)
  useDismiss(true, onClose, box)
  useEffect(() => {
    first.current?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Tab stays inside the menu while it is open.
    const onTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !box.current) return
      const items = [...box.current.querySelectorAll<HTMLElement>('a[href], button')]
      const [head, tail] = [items[0], items.at(-1)]
      if (event.shiftKey && document.activeElement === head) {
        event.preventDefault()
        tail?.focus()
      } else if (!event.shiftKey && document.activeElement === tail) {
        event.preventDefault()
        head?.focus()
      }
    }
    // The menu is for narrow screens: it closes when the window grows past 1024 px.
    const wide = window.matchMedia('(min-width: 1024px)')
    const onWide = () => wide.matches && onClose()
    window.addEventListener('keydown', onTab)
    wide.addEventListener('change', onWide)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onTab)
      wide.removeEventListener('change', onWide)
    }
  }, [onClose])
  return (
    <div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      className="fixed inset-0 z-50 overflow-y-auto bg-paper lg:hidden"
    >
      <div className="flex items-center gap-3 border-b border-rule px-4 py-2 sm:px-8">
        <a
          href="#/"
          aria-label="CS2 Prediction Lab, home"
          className="flex min-h-11 min-w-0 flex-1 items-center"
        >
          <Wordmark compact />
        </a>
        <ThemeToggle />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-ink bg-paper-3 text-ink"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d="M4 4l10 10M14 4L4 14" />
          </svg>
        </button>
      </div>
      <nav aria-label="Main" className="px-4 pt-2 pb-1 sm:px-8">
        {MAIN_PAGES.map((page, i) => (
          <a
            key={page.href}
            ref={i === 0 ? first : undefined}
            href={page.href}
            aria-current={page.active(route) ? 'page' : undefined}
            className={`flex min-h-[52px] items-center justify-between border-b border-rule font-display text-[22px] uppercase tracking-[0.02em] ${page.active(route) ? 'font-semibold text-ink' : 'font-medium text-ink-2'}`}
          >
            {page.label}
            {page.active(route) && (
              <span className="h-1.5 w-1.5 rounded-full bg-ink" aria-hidden="true" />
            )}
          </a>
        ))}
      </nav>
      <section aria-label="Switch event" className="px-4 pt-2 pb-6 sm:px-8">
        <p className="mt-2.5 font-display text-[15px] font-semibold uppercase tracking-wider text-ink-4">
          Switch event
        </p>
        <EventRows events={eventSummaries} openEventId={openEventId} inset={false} />
        <a
          href="#/events"
          className="mt-3 flex min-h-11 items-center border-t border-rule text-sm font-semibold text-ink underline underline-offset-2"
        >
          All events →
        </a>
      </section>
    </div>
  )
}
