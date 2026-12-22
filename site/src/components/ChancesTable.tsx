import { pct } from '../lib/format.ts'
import { pointChange } from '../lib/playoff-start.ts'
import { ScrollTable, STICKY } from './ScrollTable.tsx'
import { TeamLogo } from './TeamLogo.tsx'

export interface ChancesRow {
  teamId: string
  /** Seed, the stage the team starts in (projected view), or how it finished. */
  tag: string
  values: Array<number | undefined>
  /** Each value as frozen before the playoffs, for the small change number; absent until then. */
  starts?: Array<number | undefined>
  /** Tooltip with the reason behind the numbers. */
  reason?: string
}

/** A finished stage's table: what the chances are, and what it says when none were saved. */
export const BEFORE_NOTE = 'Saved before the first match, next to how each team finished'
export const NOT_SAVED = 'No chances were saved before the first match.'

interface Props {
  columns: Array<{ label: string; title: string; strong?: boolean }>
  rows: ChancesRow[]
  tagLabel: string
  /** Keeps the tag column on a phone. */
  tagOnPhones?: boolean
  name: (teamId: string) => string
  /** Footnote, e.g. an unverified veto. Marks the strong column with a "*". */
  note?: string
  /** Set when rows carry `starts`: what they are, for the tooltips ("Before the playoffs"). */
  startLabel?: string
  /** Every match is played: the values are results, not predictions. */
  settled?: boolean
  /** The stage pages: a click on a team opens its panel. */
  selected?: string
  onSelect?: (teamId: string) => void
}

/**
 * A compact odds table: team, a tag column, then probability columns (rows pre-sorted). The playoffs'
 * odds, and every finished stage's chances from before it.
 */
export function ChancesTable(props: Props) {
  const { columns, rows, tagLabel, name, note, startLabel, settled = false } = props
  const { selected, onSelect } = props
  const tagClass = props.tagOnPhones ? '' : 'max-sm:hidden'
  const changes = startLabel !== undefined && rows.some((row) => row.starts !== undefined)
  // The strong column's chances also as bars, on the scale of the best one.
  const strong = columns.findIndex((c) => c.strong)
  const best = Math.max(0, ...rows.map((row) => row.values[strong] ?? 0))
  return (
    <div className="flex flex-col gap-2">
      <ScrollTable>
        <table className="w-full min-w-[440px] max-sm:min-w-0 border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="bg-page text-left [&>th]:border-b [&>th]:border-ink font-display text-xs uppercase tracking-wider text-ink-2">
              <th className={`py-1.5 pr-2 font-semibold ${STICKY}`}>Team</th>
              <th className={`px-2 py-1.5 text-right font-semibold ${tagClass}`}>{tagLabel}</th>
              {columns.map((column) => (
                <th
                  key={column.label}
                  // With change numbers, the right padding skips the change column so the label sits
                  // over the percentage (change: w-7 + gap-1.5 = 34 px).
                  className={`px-2 py-1.5 text-right font-semibold max-sm:px-1 ${changes ? 'pr-[42px] last:pr-[34px] max-sm:pr-[38px]' : 'last:pr-0'} ${column.strong ? 'sm:w-[34%] sm:text-left' : ''}`}
                  title={column.title}
                >
                  {/* Over the percentages, which end at 76 px, before their bars. */}
                  <span
                    className={
                      column.strong && !changes ? 'sm:inline-block sm:w-[76px] sm:text-right' : ''
                    }
                  >
                    {column.label}
                    {column.strong && note ? <span aria-hidden="true">*</span> : null}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.teamId}
                className={`bg-page [&>td]:border-b [&>td]:border-rule ${onSelect ? `cursor-pointer ${selected === row.teamId ? 'over-fill' : 'hover:over-hover'}` : ''}`}
                onClick={onSelect && (() => onSelect(row.teamId))}
                title={row.reason}
              >
                <td className={`whitespace-nowrap py-2 pr-2 ${STICKY}`}>
                  <TeamLogo teamId={row.teamId} className="mr-2 align-middle" />
                  {onSelect ? (
                    <button
                      type="button"
                      aria-pressed={selected === row.teamId}
                      className={selected === row.teamId ? 'font-semibold' : ''}
                    >
                      {name(row.teamId)}
                    </button>
                  ) : (
                    name(row.teamId)
                  )}
                </td>
                <td
                  className={`num px-2 py-1.5 text-right whitespace-nowrap text-ink-2 ${tagClass}`}
                >
                  {row.tag}
                </td>
                {row.values.map((value, index) => {
                  const column = columns[index]
                  const start = row.starts?.[index]
                  const number =
                    value === undefined ? (
                      '–'
                    ) : changes ? (
                      <Change value={value} start={start} startLabel={startLabel} />
                    ) : (
                      pct(value)
                    )
                  return (
                    <td
                      key={column?.label ?? index}
                      className={`num px-2 py-2 text-right whitespace-nowrap max-sm:px-1 last:pr-0 ${value === undefined || value === 0 ? 'text-ink-3' : column?.strong ? `font-semibold ${settled || value === 1 ? 'text-ink' : 'text-accent'}` : 'text-ink-2'}`}
                    >
                      {column?.strong ? (
                        <span className="flex items-center justify-end gap-2.5">
                          <span className="flex w-[76px] shrink-0 justify-end max-sm:w-auto">
                            {number}
                          </span>
                          <span className="hidden h-1 flex-1 bg-track sm:block" aria-hidden="true">
                            <span
                              className="block h-1 bg-accent-mark"
                              style={{ width: `${best > 0 ? ((value ?? 0) / best) * 100 : 0}%` }}
                            />
                          </span>
                        </span>
                      ) : (
                        number
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollTable>
      {note && <p className="max-w-prose text-xs text-ink-3">* {note}</p>}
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
        className={`inline-block w-7 text-left text-xs font-normal ${delta === 0 ? 'text-ink-3' : 'text-ink-2'}`}
      >
        {delta === 0 ? '' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`}
      </span>
    </span>
  )
}
