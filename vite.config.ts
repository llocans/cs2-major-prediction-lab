import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import {
  Benchmarks,
  BookmakerOdds,
  EventConfig,
  EventResults,
  ModelParams,
  Ratings,
  Snapshot,
} from './data/schemas/index.ts'
import { ratingSetChain } from './engine/ratings/rating-chain.ts'
import { eventHighlights } from './site/src/lib/event-highlights.ts'
import { parseAsOf, resultsAsOf, snapshotsAsOf } from './site/src/lib/preview.ts'
import { teamNotes } from './site/src/lib/team-notes.ts'
import type { RatingSnapshot } from './site/src/lib/teams.ts'

/**
 * `virtual:engine-version`: a hash of the engine's source. The site's simulation cache keys on it, so
 * a cached result is never reused after the engine changes (also while the dev server keeps running).
 */
function engineVersion(): Plugin {
  const id = 'virtual:engine-version'
  const resolved = `\0${id}`
  const dir = fileURLToPath(new URL('./engine', import.meta.url))
  const hash = () => {
    const h = createHash('sha256')
    const files = readdirSync(dir, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
      .sort()
    for (const file of files) h.update(file).update(readFileSync(join(dir, file)))
    return h.digest('hex').slice(0, 16)
  }
  return {
    name: 'engine-version',
    resolveId: (source) => (source === id ? resolved : undefined),
    load: (moduleId) =>
      moduleId === resolved ? `export default ${JSON.stringify(hash())}` : undefined,
    handleHotUpdate({ file, server }) {
      if (!file.startsWith(dir)) return
      const mod = server.moduleGraph.getModuleById(resolved)
      if (mod) server.moduleGraph.invalidateModule(mod)
    },
  }
}

/**
 * The site never names the bookmaker behind `bookmaker-odds.json` (`docs/sources.md`): each entry's
 * source is bundled as a generic name, with no URL. The committed file keeps the full source.
 */
function genericBookmakerSource(): Plugin {
  return {
    name: 'generic-bookmaker-source',
    // Before Vite's JSON plugin turns the file into a module.
    enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]data[\\/]events[\\/][^\\/]+[\\/]bookmaker-odds\.json$/.test(id)) return undefined
      const file = JSON.parse(code) as { entries?: Array<{ source?: Record<string, unknown> }> }
      for (const entry of file.entries ?? []) {
        if (entry.source) {
          entry.source = {
            name: 'Pre-match odds, margin removed',
            retrievedAt: entry.source.retrievedAt,
          }
        }
      }
      return { code: JSON.stringify(file), map: null }
    },
  }
}

/**
 * `virtual:local-market-odds`: the bookmaker's own decimal odds (git-ignored
 * `data/events/<id>/local/market-odds.json`), for real bet slip payouts on this Mac. Only the dev
 * server serves them; `npm run build` gets an empty object, so a built site never contains them
 * (`docs/sources.md`).
 */
function localMarketOdds(): Plugin {
  const id = 'virtual:local-market-odds'
  const resolved = `\0${id}`
  let serve = false
  return {
    name: 'local-market-odds',
    configResolved(config) {
      serve = config.command === 'serve'
    },
    resolveId: (source) => (source === id ? resolved : undefined),
    load(moduleId) {
      if (moduleId !== resolved) return undefined
      if (!serve) return 'export default {}'
      const root = fileURLToPath(new URL('./data/events', import.meta.url))
      const byEvent: Record<string, unknown> = {}
      for (const event of readdirSync(root)) {
        const file = join(root, event, 'local', 'market-odds.json')
        if (!existsSync(file)) continue
        this.addWatchFile(file)
        byEvent[event] = JSON.parse(readFileSync(file, 'utf8'))
      }
      return `export default ${JSON.stringify(byEvent)}`
    },
  }
}

/**
 * `virtual:event-highlights`: per full event, how the model did and what its latest snapshot said
 * (`site/src/lib/event-highlights.ts`), worked out here from the snapshots so the home page and All
 * events never load them. Rebuilt in the dev server when an event's files change.
 */
function eventHighlightsModule(preview: { asOf?: string; fixtures: boolean }): Plugin {
  const id = 'virtual:event-highlights'
  const resolved = `\0${id}`
  const root = fileURLToPath(new URL('./data/events', import.meta.url))
  // Preview states (site/src/lib/preview.ts): the same cut and fixtures as the site's data.ts.
  const roots = [
    root,
    ...(preview.fixtures
      ? [fileURLToPath(new URL('./site/fixtures/events', import.meta.url))]
      : []),
  ]
  const asOf = parseAsOf(preview.asOf)
  return {
    name: 'event-highlights',
    resolveId: (source) => (source === id ? resolved : undefined),
    load(moduleId) {
      if (moduleId !== resolved) return undefined
      const read = (file: string) => {
        this.addWatchFile(file)
        return JSON.parse(readFileSync(file, 'utf8')) as unknown
      }
      const all = roots.flatMap((base) => readdirSync(base).map((event) => join(base, event)))
      const highlights = all.flatMap((dir) => {
        if (!existsSync(join(dir, 'config.json'))) return []
        const snapshotDir = join(dir, 'snapshots')
        const snapshots = existsSync(snapshotDir)
          ? readdirSync(snapshotDir)
              .filter((file) => file.endsWith('.json'))
              .map((file) => Snapshot.parse(read(join(snapshotDir, file))))
          : []
        const benchmarks = join(dir, 'benchmarks.json')
        const odds = join(dir, 'bookmaker-odds.json')
        const config = EventConfig.parse(read(join(dir, 'config.json')))
        const results = EventResults.parse(read(join(dir, 'results.json')))
        return [
          eventHighlights({
            config,
            results: { ...results, matches: resultsAsOf(config, results.matches, asOf) },
            snapshots: snapshotsAsOf(config, snapshots, asOf),
            benchmarks: existsSync(benchmarks) ? Benchmarks.parse(read(benchmarks)).entries : [],
            odds: existsSync(odds) ? BookmakerOdds.parse(read(odds)).entries : [],
          }),
        ]
      })
      return `export default ${JSON.stringify(highlights)}`
    },
    handleHotUpdate({ file, server }) {
      if (!file.startsWith(root)) return
      const mod = server.moduleGraph.getModuleById(resolved)
      if (mod) server.moduleGraph.invalidateModule(mod)
    },
  }
}

/**
 * `virtual:team-data`, for the Teams page: the official model's ratings after every result (the
 * history of its rating set and of those it carries on from, oldest first) and the facts read from each team's research note
 * (`site/src/lib/team-notes.ts`). Built here so the site never bundles the history files whole.
 */
function teamDataModule(): Plugin {
  const id = 'virtual:team-data'
  const resolved = `\0${id}`
  const data = fileURLToPath(new URL('./data', import.meta.url))
  return {
    name: 'team-data',
    resolveId: (source) => (source === id ? resolved : undefined),
    load(moduleId) {
      if (moduleId !== resolved) return undefined
      const read = (file: string) => {
        this.addWatchFile(file)
        return readFileSync(file, 'utf8')
      }
      const params = ModelParams.parse(JSON.parse(read(join(data, 'model', 'params.json'))))
      const archive = join(data, 'model', 'archive')
      const versions = readdirSync(archive)
        .filter((file) => file.endsWith('.json'))
        .map((file) => ModelParams.parse(JSON.parse(read(join(archive, file)))))
      // The latest version's set after the sets it carries on from, oldest first: one history.
      const files = ratingSetChain(params, [params, ...versions]).map((set) => {
        const dir = join(data, 'ratings', ...(set === 'default' ? [] : ['sets', set]), 'history')
        const saved = existsSync(dir) ? readdirSync(dir).sort() : []
        return saved.filter((file) => file.endsWith('.json')).map((file) => join(dir, file))
      })
      const applied = new Set<string>()
      // Points replayed after the fact (Ratings `replay`) come first; the first point saved at the
      // time ends them, and the Teams page says so.
      let replayed = false
      let replayedUntil: string | undefined
      let last: Record<string, number> = {}
      const history: RatingSnapshot[] = files.flatMap((ofSet) => {
        // Teams this set does not rate keep the last rating of the sets before it.
        const before = last
        return ofSet.map((file) => {
          const ratings = Ratings.parse(JSON.parse(read(file)))
          if (ratings.replay) replayed = true
          else if (replayed) replayedUntil ??= ratings.asOf
          const added = (ratings.applied ?? []).filter((match) => !applied.has(match))
          for (const match of added) applied.add(match)
          const own = Object.entries(ratings.teams).map(([team, r]) => [team, r.rating] as const)
          last = { ...before, ...Object.fromEntries(own) }
          return { asOf: ratings.asOf, added, ratings: last }
        })
      })
      const teams = join(data, 'teams')
      const notes = Object.fromEntries(
        readdirSync(teams)
          .filter((file) => file.endsWith('.md'))
          .map((file) => [file.slice(0, -3), teamNotes(read(join(teams, file)))]),
      )
      return `export default ${JSON.stringify({ history, notes, replayedUntil })}`
    },
    handleHotUpdate({ file, server }) {
      if (!file.startsWith(data)) return
      const mod = server.moduleGraph.getModuleById(resolved)
      if (mod) server.moduleGraph.invalidateModule(mod)
    },
  }
}

/** The chunk of an event's files that load with its pages (`loadEvent` in `site/src/lib/data.ts`). */
const eventChunk = (id: string): string | null => {
  const event =
    /[\\/]events[\\/]([^\\/]+)[\\/](?:snapshots[\\/].+|benchmarks|bookmaker-odds|slips|gap-parts)\.json$/.exec(
      id,
    )
  return event ? `event-${event[1]}` : null
}

export default defineConfig(({ mode }) => {
  // Preview states (site/src/lib/preview.ts), e.g. `vite --mode states` reads site/.env.states.
  const env = loadEnv(mode, fileURLToPath(new URL('./site', import.meta.url)), 'VITE_PREVIEW_')
  return {
    root: 'site',
    // Relative asset paths so the static build works from any host path.
    base: './',
    plugins: [
      genericBookmakerSource(),
      react(),
      tailwindcss(),
      engineVersion(),
      localMarketOdds(),
      teamDataModule(),
      eventHighlightsModule({
        asOf: env.VITE_PREVIEW_AS_OF,
        fixtures: env.VITE_PREVIEW_FIXTURES === '1',
      }),
    ],
    build: {
      outDir: '../dist',
      emptyOutDir: true,
      // An event's page needs all its heavy files at once: one file to fetch, not sixty.
      rolldownOptions: {
        output: {
          codeSplitting: { groups: [{ name: eventChunk, includeDependenciesRecursively: false }] },
        },
      },
    },
    server: { port: 5173, fs: { allow: ['..'] } },
    worker: { format: 'es' },
  }
})
