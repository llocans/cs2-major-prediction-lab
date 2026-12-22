import { bestVersion, versionName, zoomScale } from '../lib/track.ts'
import type { TrackedEvent } from '../pages/TrackRecordPage.tsx'

const COIN_FLIP = 0.25

/**
 * "Do new model versions help?" (canvas `TrackRecordB`): per stage that ran more than one version,
 * one bar per version of its average error on the same matches, all on one zoomed scale (it does not
 * start at zero, and says so), with a coin-flip line. Shorter is better.
 */
export function VersionBars({ events }: { events: TrackedEvent[] }) {
  const stages = events.flatMap(({ summary, accuracy }) =>
    accuracy.stages.flatMap((stage) =>
      stage.versions && stage.scored > 0
        ? [{ event: summary, stage, versions: stage.versions }]
        : [],
    ),
  )
  if (stages.length === 0) {
    return <p className="text-sm text-ink-3">TBA: no stage has run two versions yet.</p>
  }
  const named = new Set(stages.map((s) => s.event.id)).size > 1
  const { low, high } = zoomScale([
    COIN_FLIP,
    ...stages.flatMap((s) => s.versions.flatMap((v) => (v.brier === undefined ? [] : [v.brier]))),
  ])
  const at = (value: number) => `${((value - low) / (high - low)) * 100}%`
  return (
    <>
      <p className="mb-1.5 text-[13px] text-ink-3">
        Average error per stage: a shorter bar is better. Orange made the official odds; the dashed
        line is a coin flip (0.250).{' '}
        <b className="font-semibold text-ink">
          Zoomed: the axis starts at {low.toFixed(3)}, not 0.
        </b>
      </p>
      {stages.map(({ event, stage, versions }) => (
        <div
          key={`${event.id}-${stage.stage.id}`}
          className="grid grid-cols-[96px_minmax(0,1fr)] gap-3.5 border-t border-rule py-3"
        >
          <div>
            {named && <p className="text-xs text-ink-4">{event.look.mark}</p>}
            <p className="font-semibold">{stage.stage.name}</p>
            <p className="num text-xs text-ink-4">
              {stage.scored} {stage.scored === 1 ? 'match' : 'matches'}
              {stage.toPlay > 0 && ' so far'}
            </p>
            <p className="num mt-1 text-balance text-xs text-ink-2">{bestVersion(versions)}</p>
          </div>
          {/* A chart: where a bar ends is its value (data-chart: the UI audit's gap check skips it). */}
          <ul className="flex flex-col gap-1" data-chart>
            {[...versions]
              .sort((a, b) => a.version.localeCompare(b.version))
              .map((v) => {
                const official = v.role === 'main'
                return (
                  <li
                    key={v.version}
                    className="grid grid-cols-[34px_minmax(0,1fr)_40px] items-center gap-2.5"
                  >
                    <span
                      className={`num text-xs ${official ? 'font-semibold text-accent' : 'text-ink-3'}`}
                    >
                      {versionName(v.version)}
                      {official && <span className="sr-only"> (official)</span>}
                    </span>
                    <span className="relative block h-[18px]">
                      {v.brier !== undefined && (
                        <span
                          className={`absolute left-0 top-[3px] block h-3 rounded-sm ${official ? 'bg-accent-mark' : 'bg-ink-4'}`}
                          style={{ width: at(v.brier) }}
                        />
                      )}
                      <AxisBreak />
                      <span
                        className="absolute -inset-y-0.5 border-l border-dashed border-ink-2"
                        style={{ left: at(COIN_FLIP) }}
                        aria-hidden="true"
                      />
                    </span>
                    <span
                      className={`num text-right text-xs ${official ? 'font-semibold' : 'text-ink-3'}`}
                    >
                      {v.brier === undefined ? 'TBA' : v.brier.toFixed(3)}
                    </span>
                  </li>
                )
              })}
          </ul>
        </div>
      ))}
      <div
        className="grid grid-cols-[96px_minmax(0,1fr)] gap-3.5 border-t border-rule pt-1"
        aria-hidden="true"
        data-chart
      >
        <span />
        <span className="grid grid-cols-[34px_minmax(0,1fr)_40px] gap-2.5">
          <span />
          <span className="num flex justify-between text-[11px] text-ink-3">
            <span>≈ {low.toFixed(3)}</span>
            <span>{high.toFixed(3)}</span>
          </span>
        </span>
      </div>
    </>
  )
}

/** Two slashes at the foot of a bar: it is cut off, the axis does not start at zero. */
function AxisBreak() {
  return (
    <svg
      className="absolute left-1 top-[3px] h-3 w-2.5 text-panel"
      viewBox="0 0 10 12"
      aria-hidden="true"
    >
      <path d="M1 12 5 0M5 12 9 0" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}
