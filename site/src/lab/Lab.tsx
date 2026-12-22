import { type SyntheticEvent, useEffect, useState } from 'react'
import { type Experiment, experiments, type LabWidth, type Variant } from './experiments.tsx'

/**
 * The variants page (`#/lab`): two to four versions of one section with the site's real components,
 * to pick from before a UI change. Each variant is a small window of its own (an iframe on
 * `#/lab/<experiment>/<letter>`), so its width and theme are real: the phone layout is the phone
 * layout. Only in the preview-states build (main.tsx), never in the site.
 */
const WIDTHS: LabWidth[] = [1440, 1024, 375]
const THEMES = ['dark', 'light'] as const
const LETTERS = ['A', 'B', 'C', 'D']

function readHash() {
  const [path = '', search = ''] = window.location.hash.replace(/^#\/lab\/?/, '').split('?')
  const [id, letter] = path.split('/')
  return { id, letter, query: new URLSearchParams(search) }
}

export function Lab() {
  const [address, setAddress] = useState(readHash)
  useEffect(() => {
    const onChange = () => setAddress(readHash())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  const { id, letter, query } = address
  const experiment = experiments.find((e) => e.id === id) ?? experiments[0]
  if (!experiment)
    return (
      <main>
        <p className="p-8 text-sm">No open choice: experiments.tsx is empty.</p>
      </main>
    )
  const variant = letter ? experiment.variants[LETTERS.indexOf(letter)] : undefined
  if (variant && 'render' in variant)
    return <Alone variant={variant} theme={query.get('theme') ?? 'dark'} />
  return <Board experiment={experiment} query={query} />
}

/** One variant with nothing around it, in the site's page column: what a frame shows. */
function Alone({ variant, theme }: { variant: Variant; theme: string }) {
  // Set on this window only: the viewer's saved theme stays as it is.
  useEffect(() => {
    document.documentElement.dataset.theme = theme === 'light' ? 'light' : 'dark'
  }, [theme])
  // A link would open the whole site inside the small frame.
  const stay = (event: SyntheticEvent) => {
    if ((event.target as Element).closest('a[href]')) event.preventDefault()
  }
  return (
    <main className="mx-auto w-full max-w-[1400px] px-4 py-4 sm:px-8" onClickCapture={stay}>
      {variant.render()}
    </main>
  )
}

function Board({ experiment, query }: { experiment: Experiment; query: URLSearchParams }) {
  const width = WIDTHS.find((w) => String(w) === query.get('width')) ?? experiment.width
  const { pages } = experiment
  const page = pages?.find((p) => p.label === query.get('page')) ?? pages?.[0]
  // Whole pages: one theme at a time, eight copies of the site at once are slow.
  const theme = query.get('theme') ?? experiment.theme ?? (pages && THEMES[0])
  const themes = THEMES.filter((t) => (theme ?? t) === t)
  const to = (change: Record<string, string | undefined>) => {
    const next = new URLSearchParams(query)
    for (const [key, value] of Object.entries(change)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    return `#/lab/${experiment.id}${next.size ? `?${next}` : ''}`
  }
  return (
    <main className="flex flex-col gap-4 p-4">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold uppercase">{experiment.title}</h1>
        <p className="text-sm text-ink-2">{experiment.question}</p>
        <nav className="flex flex-wrap gap-x-8 gap-y-2" aria-label="Variants">
          {experiments.length > 1 && (
            <Choice
              items={experiments.map((e) => ({
                label: e.title,
                href: `#/lab/${e.id}`,
                on: e === experiment,
              }))}
            />
          )}
          <Choice
            items={WIDTHS.map((w) => ({
              label: `${w} px`,
              href: to({ width: String(w) }),
              on: w === width,
            }))}
          />
          <Choice
            items={(pages ? THEMES : [undefined, ...THEMES]).map((t) => ({
              label: t ?? 'both themes',
              href: to({ theme: t }),
              on: t === theme,
            }))}
          />
          {pages && (
            <Choice
              items={pages.map((p) => ({
                label: p.label,
                href: to({ page: p.label }),
                on: p === page,
              }))}
            />
          )}
        </nav>
      </header>
      {themes.map((theme) => (
        // Side by side while they fit at full size, else one under another; never scaled down.
        <div key={theme} className="flex flex-wrap items-start gap-4 overflow-x-auto" data-scrolls>
          {experiment.variants.map((variant, i) =>
            variant ? (
              <figure key={variant.name} style={{ width }}>
                <figcaption className="pb-2 text-sm text-ink-2">
                  <b className="font-semibold text-ink">{LETTERS[i]}</b> {variant.name}
                </figcaption>
                <Frame
                  // A frame whose address changes only after the `#` does not load anew.
                  key={`${page?.label} ${theme}`}
                  title={`${LETTERS[i]}, ${width} px, ${theme}`}
                  src={
                    'search' in variant
                      ? `?${variant.search}&theme=${theme}${page?.hash ?? '#/'}`
                      : `#/lab/${experiment.id}/${LETTERS[i]}?theme=${theme}`
                  }
                  width={width}
                />
              </figure>
            ) : null,
          )}
        </div>
      ))}
    </main>
  )
}

function Choice({ items }: { items: Array<{ label: string; href: string; on: boolean }> }) {
  return (
    <span className="flex gap-4">
      {items.map((item) => (
        <a
          key={item.href}
          href={item.href}
          aria-current={item.on ? 'true' : undefined}
          className={`inline-flex min-h-6 items-center text-sm ${item.on ? 'text-ink underline underline-offset-4' : 'text-ink-3 hover:text-ink'}`}
        >
          {item.label}
        </a>
      ))}
    </span>
  )
}

/** A variant's window, as tall as what it shows. */
function Frame({ title, src, width }: { title: string; src: string; width: LabWidth }) {
  const [height, setHeight] = useState(400)
  const [body, setBody] = useState<HTMLElement>()
  useEffect(() => {
    if (!body) return
    const observer = new ResizeObserver(() => setHeight(body.offsetHeight))
    observer.observe(body)
    return () => observer.disconnect()
  }, [body])
  return (
    <iframe
      title={title}
      src={src}
      style={{ width, height }}
      className="block bg-page"
      onLoad={(event) => setBody(event.currentTarget.contentDocument?.body)}
    />
  )
}
