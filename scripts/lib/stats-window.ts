/**
 * Team stats read from HLTV are kept as one file per team, all from one window, and a model version
 * only accepts the window it was made for. Importing another window would replace what a finished
 * event was predicted from, so the importers refuse it.
 */
import { globSync, readFileSync } from 'node:fs'
import { z } from 'zod'
import { repoPath } from './files.ts'

const Windowed = z.object({ window: z.object({ from: z.string(), to: z.string() }) })

/** Throws when a stats folder (e.g. "data/teams/vetoes") holds files from another window. */
export function assertStatsWindow(folder: string, from: string, to: string): void {
  for (const file of globSync(`${folder}/*.json`, { cwd: repoPath() })) {
    const { window } = Windowed.parse(JSON.parse(readFileSync(repoPath(file), 'utf8')))
    if (window.from === from && window.to === to) continue
    throw new Error(
      `${folder} holds stats from ${window.from} to ${window.to} (${file}), which finished events ` +
        `still use; stats from ${from} to ${to} need a folder of their own first`,
    )
  }
}
