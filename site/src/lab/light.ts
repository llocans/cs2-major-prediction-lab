/**
 * The light-theme colour options on the real site: `?light=B` before the `#` turns one on for the
 * whole visit (`http://localhost:5174/?light=B#/teams`) and opens the light theme without saving it.
 * A small bar at the bottom switches between them on the page that is open; inside a frame of
 * `#/lab/light` the bar is left out. Loaded only by the development server and the preview-states
 * build (main.tsx). Goes with light.css once the pick is made.
 */
import './light.css'

export const LIGHT = [
  { id: 'A', name: 'Today' },
  { id: 'B', name: 'Deeper' },
  { id: 'C', name: 'Brighter' },
  { id: 'D', name: 'Chips' },
] as const

const root = document.documentElement

function show(id: string) {
  if (id !== 'A' && LIGHT.some((l) => l.id === id)) root.dataset.light = id
  else delete root.dataset.light
}

export function startLight(query: URLSearchParams) {
  show(query.get('light') ?? 'A')
  // The options change the light theme only, so that is what opens unless the address says dark.
  root.dataset.theme = query.get('theme') === 'dark' ? 'dark' : 'light'
  if (window.parent === window) document.body.append(bar())
}

function bar(): HTMLElement {
  const nav = document.createElement('nav')
  nav.setAttribute('aria-label', 'Light colour options')
  nav.className =
    'fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-lg border border-banner-rule bg-banner p-1 text-sm text-banner-ink'
  const paint = () => {
    for (const button of nav.querySelectorAll('button'))
      button.setAttribute('aria-pressed', String(button.value === (root.dataset.light ?? 'A')))
  }
  for (const { id, name } of LIGHT) {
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
      url.searchParams.set('light', id)
      window.history.replaceState(window.history.state, '', url)
      paint()
    })
    nav.append(button)
  }
  paint()
  return nav
}
