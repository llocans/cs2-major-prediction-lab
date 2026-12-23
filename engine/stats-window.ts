import type { ModelParams } from '../data/schemas/model.ts'

/**
 * The HLTV data window a model version reads (map stats, pick and ban shares, match histories). Each
 * window's files are kept apart, so a new read never changes a finished event. Pure.
 */
export interface StatsWindow {
  from: string
  to: string
}

/** The first window, read for PGL Singapore 2026: v0.1.0, which names none, uses it. */
export const FIRST_STATS_WINDOW: StatsWindow = { from: '2026-08-21', to: '2026-11-21' }

/** "2026-08-21_2026-11-21". */
export const statsWindowKey = ({ from, to }: StatsWindow): string => `${from}_${to}`

/** The window of a version's rating build: match histories, and the map stats next to them. */
export function buildWindow(params: ModelParams): StatsWindow {
  return params.ratingBuild?.window ?? habitsWindow(params)
}

/** The window of a version's pick and ban shares. */
export function habitsWindow(params: ModelParams): StatsWindow {
  return params.veto.habits?.window ?? FIRST_STATS_WINDOW
}
