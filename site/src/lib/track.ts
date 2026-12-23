/**
 * The site-wide Track record page (canvas `TrackRecordB`, `TrackEventOpen`): every event's Accuracy
 * numbers (`lib/accuracy.ts`) added up. Pure: the caller passes each event's accuracy.
 */
import { type CalibrationBin, favouriteCalibration } from '../../../engine/scoring.ts'
import type { VersionScore } from '../../../engine/track-record.ts'
import type { Accuracy } from './accuracy.ts'

export interface TrackTotals {
  /** Events with at least one scored match. */
  events: number
  scored: number
  favouriteWon: number
  /** Mean squared error over every scored match. */
  brier: number | undefined
  /** Model and market on the same matches: those with logged odds. */
  market: { matches: number; model: number; market: number } | undefined
  /** By the favourite's chance. */
  calibration: CalibrationBin[]
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

/**
 * The record over every event. Backtests are replays, not predictions saved before the round, so
 * they are left out here and keep their own row.
 */
export function trackTotals(
  events: ReadonlyArray<{ accuracy: Accuracy; backtest?: boolean }>,
): TrackTotals {
  const counted = events.filter((e) => !e.backtest && e.accuracy.scored > 0).map((e) => e.accuracy)
  const scored = sum(counted.map((a) => a.scored))
  const markets = counted.flatMap((a) => (a.market ? [a.market] : []))
  const matches = sum(markets.map((m) => m.matches))
  return {
    events: counted.length,
    scored,
    favouriteWon: sum(counted.map((a) => a.favouriteWon)),
    // A mean of means, each weighted by its matches, is the mean over all of them.
    brier: scored > 0 ? sum(counted.map((a) => (a.brier ?? 0) * a.scored)) / scored : undefined,
    market:
      matches > 0
        ? {
            matches,
            model: sum(markets.map((m) => m.model * m.matches)) / matches,
            market: sum(markets.map((m) => m.market * m.matches)) / matches,
          }
        : undefined,
    calibration: favouriteCalibration(
      counted
        .flatMap((a) => a.stages)
        .flatMap((s) => s.rounds)
        .flatMap((r) => r.matches)
        .flatMap((m) =>
          m.winner
            ? [{ p: m.p, outcome: m.winner === m.favourite ? (1 as const) : (0 as const) }]
            : [],
        ),
    ),
  }
}

/** -1 when the first error is lower, 1 when higher, 0 when they print the same (3 decimals). */
export function compareErrors(a: number, b: number): -1 | 0 | 1 {
  const difference = Math.round(a * 1000) - Math.round(b * 1000)
  return difference < 0 ? -1 : difference > 0 ? 1 : 0
}

/** Who was closer on the same matches: -1 the model, 1 the market, 0 within 0.005 (level). */
export function marketSide(model: number, market: number): -1 | 0 | 1 {
  if (Math.abs(model - market) <= 0.005) return 0
  return model < market ? -1 : 1
}

/**
 * The version bars' zoomed scale: from about 0.02 below the smallest error to just above the largest,
 * in whole hundredths, so gaps of a few thousandths show. The chart says the axis does not start at 0.
 */
export function zoomScale(values: readonly number[]): { low: number; high: number } {
  const steps = values.map((v) => Math.round(v * 1000))
  const low = Math.max(0, Math.floor((Math.min(...steps) - 20) / 10) * 10)
  const high = Math.ceil((Math.max(...steps) + 5) / 10) * 10
  return { low: low / 1000, high: high / 1000 }
}

const versionName = (version: string) => `v${version.replace(/\.0$/, '')}`

/** "v0.4 best, by 0.004", or "v0.2 and v0.3 level" when the best two print the same error. */
export function bestVersion(versions: readonly VersionScore[]): string | undefined {
  const ranked = versions
    .flatMap((v) => (v.brier === undefined ? [] : [{ version: v.version, brier: v.brier }]))
    .sort((a, b) => a.brier - b.brier)
  const [best, next] = ranked
  if (!best || !next) return undefined
  const level = ranked.filter((v) => compareErrors(v.brier, best.brier) === 0)
  if (level.length > 1) {
    return `${level
      .map((v) => versionName(v.version))
      .sort()
      .join(' and ')} level`
  }
  const gap = (Math.round(next.brier * 1000) - Math.round(best.brier * 1000)) / 1000
  return `${versionName(best.version)} best, by ${gap.toFixed(3)}`
}

export { versionName }
