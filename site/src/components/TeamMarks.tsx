import type { TeamResult } from '../lib/teams.ts'

/** A team's last results as W / L squares, oldest first; `name` writes the opponent on hover. */
export function FormSquares(props: {
  results: readonly TeamResult[]
  name: (teamId: string) => string
  size?: 'sm' | 'lg'
}) {
  const { results, name, size = 'sm' } = props
  if (results.length === 0) return <span className="text-xs text-ink-3">No matches yet</span>
  const box = size === 'lg' ? 'h-[22px] w-[22px] text-[11px]' : 'h-3.5 w-3.5 text-[9px]'
  return (
    <span className={`flex ${size === 'lg' ? 'gap-1' : 'gap-[3px]'}`}>
      {results.map((r) => (
        <span
          key={r.matchId}
          title={`${r.won ? 'Won' : 'Lost'} against ${name(r.opponent)}`}
          className={`inline-flex items-center justify-center rounded-md font-bold leading-none text-paper ${box} ${r.won ? 'bg-win' : 'bg-loss'}`}
        >
          {r.won ? 'W' : 'L'}
        </span>
      ))}
    </span>
  )
}

/** Places moved in the ratings: green up, red down, a dash for none. */
export function RankMove({ move, since }: { move: number | undefined; since?: string }) {
  if (move === undefined) return null
  const style =
    move > 0
      ? 'bg-win-soft text-win'
      : move < 0
        ? 'bg-loss-soft text-loss'
        : 'bg-paper-3 text-ink-3'
  const words = move === 0 ? 'Same place' : `${move > 0 ? 'Up' : 'Down'} ${Math.abs(move)} places`
  return (
    <span
      className={`num rounded-md px-1.5 py-px font-semibold ${style}`}
      title={since ? `${words} since ${since}` : words}
    >
      {move > 0 ? `▲ ${move}` : move < 0 ? `▼ ${-move}` : '–'}
    </span>
  )
}
