import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
// Self-hosted fonts (SIL OFL, design.md "Type"): no call to Google Fonts.
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/ibm-plex-sans/latin-ext-400.css'
import '@fontsource/ibm-plex-sans/latin-ext-500.css'
import '@fontsource/ibm-plex-sans/latin-ext-600.css'
import './theme.css'

/**
 * The variants page (`#/lab`, site/src/lab/), only in the development server and the preview-states
 * build: a normal build drops the imports, so none of its code ships (lib/lab-build.test.ts).
 */
const LAB = import.meta.env.DEV || import.meta.env.VITE_PREVIEW_FIXTURES === '1'
const labOpen = () => LAB && /^#\/lab(\/|\?|$)/.test(window.location.hash)

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')
const Shell = LAB && labOpen() ? (await import('./lab/Lab.tsx')).Lab : App
if (LAB) {
  const search = new URLSearchParams(window.location.search)
  if (search.has('levels')) (await import('./lab/levels.ts')).startLevels(search)
  const opened = labOpen()
  window.addEventListener('hashchange', () => labOpen() !== opened && window.location.reload())
}
createRoot(root).render(
  <StrictMode>
    <Shell />
  </StrictMode>,
)
