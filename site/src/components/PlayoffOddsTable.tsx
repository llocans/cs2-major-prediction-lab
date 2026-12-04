import { pct } from '../lib/format.ts'
import { pointChange } from '../lib/playoff-start.ts'
import { TeamLogo } from './TeamLogo.tsx'

export interface PlayoffOddsRow {
  teamId: string
  /** Seed in the playoffs, or the stage the team starts in (projected view). */
  tag: string
  values: Array<number | undefined>
  /** Each value as frozen before the playoffs, for the small change number; absent until then. */
  starts?: Array<number | undefined>
  /** Tooltip with the reason behind the numbers. */
  reason?: string
}

interface Props {
  columns: Array<{ label: string; title: string; strong?: boolean }>
  rows: PlayoffOddsRow[]
  tagLabel: string
  name: (teamId: string) => string
  /** Footnote, e.g. an unverified veto. Marks the strong column with a "*". */
  note?: string
  /** Set when rows carry `starts`: when they were frozen, for the tooltips ("Before the playoffs"). */
  startLabel?: string
}

/** A compact odds table: team, a tag column, then probability columns (rows pre-sorted). */
export function PlayoffOddsTable({ columns, rows, tagLabel, name, note, startLabel }: Props) {
  const changes = startLabel !== undefined && rows.some((row) => row.starts !== undefined)
  return (
    <div className="flex flex-col gap-2">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-ink text-left font-display text-xs uppercase tracking-wider text-ink-2">
            <th className="py-1.5 pr-2 font-semibold">Team</th>
            <th className="px-2 py-1.5 text-right font-semibold">{tagLabel}</th>
            {columns.map((column) => (
              <th
                key={column.label}
                // With change numbers, the right padding on wide screens skips the change column so
                // the label sits over the percentage (change: w-7 + gap-1.5 = 34 px).
                className={`px-2 py-1.5 text-right font-semibold ${changes ? 'sm:pr-[42px] sm:last:pr-[34px]' : ''} last:pr-0`}
                title={
                  changes
                    ? `${column.title}. The small number is the change since the playoffs began.`
                    : column.title
                }
              >
                {column.label}
                {column.strong && note ? <span aria-hidden="true">*</span> : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.teamId} className="border-b border-rule" title={row.reason}>
              <td className="py-1.5 pr-2">
                <TeamLogo teamId={row.teamId} className="mr-2 align-middle" />
                {name(row.teamId)}
              </td>
              <td className="num px-2 py-1.5 text-right text-ink-2">{row.tag}</td>
              {row.values.map((value, index) => {
                const column = columns[index]
                const start = row.starts?.[index]
                return (
                  <td
                    key={column?.label ?? index}
                    className={`num px-2 py-1.5 text-right last:pr-0 ${value === undefined ? 'text-ink-3' : column?.strong ? 'font-semibold text-accent' : 'text-accent'}`}
                  >
                    {value === undefined ? (
                      '–'
                    ) : changes ? (
                      <Change value={value} start={start} startLabel={startLabel} />
                    ) : (
                      pct(value)
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {note && <p className="text-xs text-ink-3">* {note}</p>}
    </div>
  )
}

/** A chance and how many points it moved since the playoffs were frozen (shown from 1 point up). */
function Change(props: { value: number; start: number | undefined; startLabel: string }) {
  const { value, start, startLabel } = props
  const delta = start === undefined ? 0 : pointChange(value, start)
  return (
    <span
      className="inline-flex items-center justify-end gap-1.5"
      title={start === undefined ? undefined : `${startLabel}: ${pct(start)}, now ${pct(value)}`}
    >
      {pct(value)}
      <span
        className={`hidden w-7 text-left text-xs font-normal sm:inline-block ${delta > 0 ? 'text-win' : delta < 0 ? 'text-loss' : 'text-ink-3'}`}
      >
        {delta === 0 ? '' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`}
      </span>
    </span>
  )
}
