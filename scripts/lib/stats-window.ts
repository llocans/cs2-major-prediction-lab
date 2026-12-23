/**
 * Where team stats read from HLTV live: one folder per data window, so reading a newer window can
 * never replace what a finished event was predicted from. The first window (PGL Singapore 2026) keeps
 * its place in `data/teams/<kind>/`; every other one is `data/teams/stats/<from>_<to>/<kind>/`.
 */
import { globSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { z } from 'zod'
import {
  buildWindow,
  FIRST_STATS_WINDOW,
  habitsWindow,
  type StatsWindow,
  statsWindowKey,
} from '../../engine/stats-window.ts'
import { repoPath } from './files.ts'
import { allParams } from './model-versions.ts'

export type StatsKind = 'maps' | 'vetoes' | 'matches'

const Windowed = z.object({ window: z.object({ from: z.string(), to: z.string() }) })

/** The repo-relative folder of one kind of stats for a window. */
export function statsFolder(kind: StatsKind, window: StatsWindow): string {
  const key = statsWindowKey(window)
  return key === statsWindowKey(FIRST_STATS_WINDOW)
    ? `data/teams/${kind}`
    : `data/teams/stats/${key}/${kind}`
}

/** The files of one kind for a window. Throws when one of them says it is from another window. */
export function statsFiles(kind: StatsKind, window: StatsWindow): string[] {
  const folder = statsFolder(kind, window)
  return globSync(`${folder}/*.json`, { cwd: repoPath() })
    .sort()
    .map((file) => {
      const found = Windowed.parse(JSON.parse(readFileSync(repoPath(file), 'utf8'))).window
      if (found.from !== window.from || found.to !== window.to) {
        throw new Error(
          `${file} holds stats from ${found.from} to ${found.to}, but its folder is for ` +
            `${window.from} to ${window.to}`,
        )
      }
      return repoPath(file)
    })
}

/** Problems with any stats folder: a file whose own window is not its folder's. */
export function statsFolderProblems(): string[] {
  const windows = globSync('data/teams/stats/*/', { cwd: repoPath() }).map((folder) => {
    const [from = '', to = ''] = basename(folder).split('_')
    return { from, to }
  })
  return [FIRST_STATS_WINDOW, ...windows].flatMap((window) =>
    (['maps', 'vetoes', 'matches'] as const).flatMap((kind) => {
      try {
        statsFiles(kind, window)
        return []
      } catch (error) {
        return [String(error)]
      }
    }),
  )
}

/** The importers' window: checked, its folder too, with a warning when no model version reads it. */
export function importWindow(kind: StatsKind, from: string, to: string): StatsWindow {
  const window = parseWindow(from, to)
  statsFiles(kind, window)
  const key = statsWindowKey(window)
  const used = allParams().flatMap((p) => [buildWindow(p), habitsWindow(p)])
  if (!used.some((w) => statsWindowKey(w) === key)) {
    console.warn(`Note: no model version reads the window ${from} to ${to} yet (docs/model.md)`)
  }
  return window
}

/** The importers' arguments as a window. Throws on a date that is not one, or the wrong way round. */
export function parseWindow(from: string, to: string): StatsWindow {
  if (![from, to].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) || from >= to) {
    throw new Error(`Not a data window: ${from} to ${to}`)
  }
  return { from, to }
}
