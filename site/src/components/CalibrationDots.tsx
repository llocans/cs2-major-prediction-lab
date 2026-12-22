import type { CalibrationBin } from '../../../engine/scoring.ts'
import { pct } from '../lib/format.ts'

/** A band's name: "50–60%", the last one "80% and up". */
const band = (bin: CalibrationBin) =>
  bin.to >= 1 ? `${pct(bin.from)} and up` : `${Math.round(bin.from * 100)}–${pct(bin.to)}`

/**
 * "Were the percentages honest?" (canvas `TrackRecordB`): per band of the favourite's chance, a dot
 * for what we said (the average) and a ring for how often the favourite won, on one scale. The
 * closer the two, the more honest. Read out in words for screen readers.
 */
export function CalibrationDots({ bins }: { bins: CalibrationBin[] }) {
  // One scale for every row, from 40% unless a band happened even less often.
  const low = Math.min(0.4, ...bins.map((b) => Math.floor(b.observed * 10) / 10))
  const at = (p: number) => `${((p - low) / (1 - low)) * 100}%`
  return (
    <div>
      {bins.map((bin) => {
        const won = Math.round(bin.observed * bin.count)
        return (
          <div
            key={bin.from}
            className="grid grid-cols-[82px_minmax(0,1fr)_60px] items-center gap-3 border-t border-rule py-2.5"
          >
            <span className="num text-[13px] text-ink-2">{band(bin)}</span>
            <span
              className="relative mx-1.5 h-4"
              role="img"
              aria-label={`We said ${pct(bin.predicted)} on average; the favourite won ${pct(bin.observed)}.`}
              title={`we said ${pct(bin.predicted)}, won ${pct(bin.observed)}`}
            >
              <span className="absolute inset-x-0 top-[7px] h-0.5 bg-rule" />
              <span
                className="absolute top-[7px] h-0.5 bg-ink-3"
                style={{
                  left: at(Math.min(bin.predicted, bin.observed)),
                  width: `${(Math.abs(bin.predicted - bin.observed) / (1 - low)) * 100}%`,
                }}
              />
              <span
                className="absolute top-0.5 -ml-1.5 size-3 rounded-full bg-accent-mark"
                style={{ left: at(bin.predicted) }}
              />
              <span
                className="absolute top-0.5 -ml-1.5 size-3 rounded-full border-[3px] border-ink"
                style={{ left: at(bin.observed) }}
              />
            </span>
            <span className="num text-right text-xs text-ink-3">
              {won} of {bin.count}
            </span>
          </div>
        )
      })}
      <p
        className="num flex justify-between pl-[100px] pr-[72px] text-xs text-ink-4"
        aria-hidden="true"
        data-chart
      >
        <span>{pct(low)}</span>
        <span>100%</span>
      </p>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-accent-mark" /> what we said (average)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-full border-[3px] border-ink" /> how often the favourite
          won
        </span>
      </p>
    </div>
  )
}
