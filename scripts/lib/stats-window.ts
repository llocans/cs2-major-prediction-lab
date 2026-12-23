/**
 * Where team stats read from HLTV live: one folder per data window, so reading a newer window can
 * never replace what a finished event was predicted from. The first window (PGL Singapore 2026) keeps
 * its place in `data/teams/<kind>/`; every other one is `data/teams/stats/<from>_<to>/<kind>/`.
 */
import { globSync, readFileSync } from 'node:fs'
import { z } from 'zod'
import { FIRST_STATS_WINDOW, type StatsWindow, statsWindowKey } from '../../engine/stats-window.ts'
import { repoPath } from './files.ts'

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

/** The importers' arguments as a window. Throws on a date that is not one, or the wrong way round. */
export function parseWindow(from: string, to: string): StatsWindow {
  if (![from, to].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) || from >= to) {
    throw new Error(`Not a data window: ${from} to ${to}`)
  }
  return { from, to }
}
