/**
 * The background-level options on the real site: `?levels=B` before the `#` turns one on for the
 * whole visit (`http://localhost:5174/?levels=B#/teams`), `&theme=light` sets the theme without
 * saving it. A small bar at the bottom switches between them on the page that is open; inside a
 * frame of `#/lab/levels` the bar is left out. Loaded only by the development server and the
 * preview-states build (main.tsx). Goes with levels.css once the pick is made.
 */
import './levels.css'

export const LEVELS = [
  { id: 'A', name: 'Today' },
  { id: 'B', name: 'Steps' },
  { id: 'C', name: 'Charcoal' },
  { id: 'D', name: 'Lines' },
] as const

const root = document.documentElement

function show(id: string) {
  if (id !== 'A' && LEVELS.some((l) => l.id === id)) root.dataset.levels = id
  else delete root.dataset.levels
}

export function startLevels(query: URLSearchParams) {
  show(query.get('levels') ?? 'A')
  const theme = query.get('theme')
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme
  // The options are written per picked theme, so a system theme is written out too.
  else if (!root.dataset.theme)
    root.dataset.theme = window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
  if (window.parent === window) document.body.append(bar())
}

function bar(): HTMLElement {
  const nav = document.createElement('nav')
  nav.setAttribute('aria-label', 'Background options')
  nav.className =
    'fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-lg border border-banner-rule bg-banner p-1 text-sm text-banner-ink'
  const paint = () => {
    for (const button of nav.querySelectorAll('button'))
      button.setAttribute('aria-pressed', String(button.value === (root.dataset.levels ?? 'A')))
  }
  for (const { id, name } of LEVELS) {
    const button = document.createElement('button')
    button.type = 'button'
    button.value = id
    button.textContent = `${id} ${name}`
    button.className =
      'min-h-10 whitespace-nowrap rounded-md px-3 aria-pressed:bg-banner-ink aria-pressed:text-banner max-sm:px-2'
    button.addEventListener('click', () => {
      show(id)
      // Kept in the address, so a reload or a shared link shows the same option.
      const url = new URL(window.location.href)
      url.searchParams.set('levels', id)
      window.history.replaceState(window.history.state, '', url)
      paint()
    })
    nav.append(button)
  }
  paint()
  return nav
}
