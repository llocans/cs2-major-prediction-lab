import { useId } from 'react'
import type { BracketRound } from '../../../engine/swiss/bracket.ts'
import { type GroupSlot, LAYOUT, type Slot } from './bracket-layout.ts'

/** Where the winners and losers of a group go: the next round's group, or a result box. */
export function target(slots: readonly Slot[], from: GroupSlot, wins: number, losses: number) {
  return slots.find((s) =>
    s.kind === 'group'
      ? s.round === from.round + 1 && s.wins === wins && s.losses === losses
      : s.records.some((r) => r.wins === wins && r.losses === losses),
  )
}

/** The short arrows after each group: how far they reach and how steeply they climb or drop. */
const ARROW = { inset: 7, rise: 14, spread: 5, vertical: 18, edge: 4, margin: 12 }

/**
 * Where an arrow starts: as close to `wanted` as possible while inside its own group's range and the
 * range that puts its tip beside the target. If the two don't overlap, the end of the group's
 * range nearest the target.
 */
function slide(wanted: number, own: [number, number], aim: [number, number]): number {
  const lo = Math.max(own[0], aim[0])
  const hi = Math.min(own[1], aim[1])
  if (lo <= hi) return Math.min(Math.max(wanted, lo), hi)
  return aim[1] < own[0] ? own[0] : own[1]
}

/**
 * The same pair of short arrows after every group: winners up-right (green), losers down-right
 * (red). They point the way instead of reaching the target, so every pair looks the same. The 2-2
 * group, whose 3-2 and 2-3 boxes sit above and below it in the same column, gets short vertical
 * arrows instead. Solid once the group's matches are all played, dashed while they are predictions.
 */
export function Connectors({ slots, rounds }: { slots: Slot[]; rounds: BracketRound[] }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const lines: Array<{ d: string; win: boolean; done: boolean }> = []
  for (const from of slots) {
    if (from.kind !== 'group') continue
    const group = rounds
      .find((r) => r.round === from.round)
      ?.groups.find((g) => g.record === `${from.wins}-${from.losses}`)
    // What-if overrides are still predictions: only real results make the arrows solid.
    const done = group?.matches.every((m) => m.kind === 'real') ?? false
    const body = from.y + LAYOUT.headerHeight + (from.height - LAYOUT.headerHeight) / 2
    for (const win of [true, false]) {
      const to = target(slots, from, from.wins + (win ? 1 : 0), from.losses + (win ? 0 : 1))
      if (!to) continue
      if (to.round === from.round) {
        const mid = from.x + LAYOUT.columnWidth / 2
        const y = win ? from.y - ARROW.edge : from.y + from.height + ARROW.edge
        const end = win ? y - ARROW.vertical : y + ARROW.vertical
        lines.push({ d: `M${mid},${y} V${end}`, win, done })
        continue
      }
      const x1 = from.x + LAYOUT.columnWidth + ARROW.inset
      const x2 = from.x + LAYOUT.columnWidth + LAYOUT.columnGap - ARROW.inset
      const s = win ? -1 : 1
      // Same length and angle everywhere; only the start slides along the group's edge, so the tip
      // lands beside its target and never next to another box.
      const own: [number, number] = [from.y + ARROW.margin, from.y + from.height - ARROW.margin]
      const aim: [number, number] = [
        to.y + ARROW.margin - s * ARROW.rise,
        to.y + to.height - ARROW.margin - s * ARROW.rise,
      ]
      const y1 = slide(body + s * ARROW.spread, own, aim)
      lines.push({ d: `M${x1},${y1} L${x2},${y1 + s * ARROW.rise}`, win, done })
    }
  }
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        {(['win', 'loss'] as const).map((kind) => (
          <marker
            key={kind}
            id={`${id}-${kind}`}
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L8,4 L0,8 z" fill={kind === 'win' ? 'var(--win-mark)' : 'var(--loss)'} />
          </marker>
        ))}
      </defs>
      {lines.map(({ d, win, done }) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke={win ? 'var(--win-mark)' : 'var(--loss)'}
          strokeWidth={2}
          strokeDasharray={done ? undefined : '5 4'}
          strokeLinecap="round"
          strokeLinejoin="round"
          markerEnd={`url(#${id}-${win ? 'win' : 'loss'})`}
          opacity={done ? 1 : 0.7}
        />
      ))}
    </svg>
  )
}
