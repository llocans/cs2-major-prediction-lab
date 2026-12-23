/**
 * What a lineup change does to a team's results: the evidence behind the fixed lineup table
 * (docs/event-blueprint.md). Reads every match in Valve's ranking files, which name the five who
 * played, runs a plain Elo over them, and fits how far teams fall short of it in the first matches
 * after a change. Prints a table, writes nothing. Takes about 10 seconds.
 *
 * Needs a copy of Valve's repository outside this one:
 *   git clone --depth 1 https://github.com/ValveSoftware/counter-strike_regional_standings <folder>
 * Usage: node scripts/research/lineup-effect.ts <folder> [--matches 10] [--min-rating 1200]
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { nameKey } from '../lib/vrs.ts'

const args = process.argv.slice(2)
const [folder] = args
const option = (name: string, fallback: number) => {
  const at = args.indexOf(name)
  return at === -1 ? fallback : Number(args[at + 1])
}
/** Matches after the change that count. */
const FIRST = option('--matches', 10)
/** Weakest rating of either team. */
const MIN_RATING = option('--min-rating', 1200)
if (!folder || !existsSync(join(folder, 'live'))) {
  console.error("Usage: node scripts/research/lineup-effect.ts <folder with Valve's repository>")
  process.exit(1)
}

interface Side {
  team: string
  five: string[]
  won: boolean
}
interface Match {
  date: string
  id: number
  a: Side
  b: Side
}
const TYPES = ['1 new player', '2 new players', '3 or more', 'stand-in'] as const
type Type = (typeof TYPES)[number]

// 1. Every match once: each file repeats six months, so a file adds only those since the last list.
const matches: Match[] = []
const firstPoints = new Map<string, number>()
let previous = ''
for (const year of readdirSync(join(folder, 'live')).filter((y) => /^\d{4}$/.test(y))) {
  const lists = join(folder, 'live', year, 'details')
  for (const list of readdirSync(lists).filter((d) => /^\d{4}_\d{2}_\d{2}$/.test(d))) {
    const until = list.replaceAll('_', '-')
    const byId = new Map<string, { date: string; sides: Side[] }>()
    for (const file of readdirSync(join(lists, list))) {
      const text = readFileSync(join(lists, list, file), 'utf8')
      const team = nameKey(/Team Name: (.*?)<br/.exec(text)?.[1] ?? '')
      const points = Number(/Final Rank Value:\s+([\d.]+)/.exec(text)?.[1])
      if (!firstPoints.has(team)) firstPoints.set(team, points)
      for (const line of text.split('\n')) {
        const cells = line.split('|').map((cell) => cell.trim())
        const [, , id = '', date = '', , result = ''] = cells
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[WL]$/.test(result)) continue
        if (date <= previous || date > until) continue
        const five = (cells[12] ?? '').split(',').map((p) => p.trim().toLowerCase())
        if (five.length !== 5) continue
        const match = byId.get(id) ?? { date, sides: [] }
        match.sides.push({ team, five, won: result === 'W' })
        byId.set(id, match)
      }
    }
    for (const [id, { date, sides }] of byId) {
      const [a, b] = sides
      if (a && b && sides.length === 2 && a.team !== b.team && a.won !== b.won) {
        matches.push({ date, id: Number(id), a, b })
      }
    }
    previous = until
  }
}
// Within one list a lower id is the later match.
matches.sort((x, y) => x.date.localeCompare(y.date) || y.id - x.id)

// 2. A plain Elo (fitted: K 24, faster at first) and each side's lineup state before every match.
const q = Math.log(10) / 400
const chance = (x: number) => 1 / (1 + Math.exp(-x))
const rating = new Map<string, number>()
const history = new Map<string, Array<{ date: string; five: string[]; match: number }>>()
const rated = matches.map((m, index) => {
  const at = (team: string) =>
    rating.get(team) ?? 1500 + 0.5 * ((firstPoints.get(team) ?? 800) - 1500)
  const [ra, rb] = [at(m.a.team), at(m.b.team)]
  const played = (team: string) => history.get(team)?.length ?? 0
  const [na, nb] = [played(m.a.team), played(m.b.team)]
  const surprise = (m.a.won ? 1 : 0) - chance(q * (ra - rb))
  const step = (n: number) => 24 + 30 * Math.exp(-n / 15)
  rating.set(m.a.team, ra + step(na) * surprise)
  rating.set(m.b.team, rb - step(nb) * surprise)
  for (const side of [m.a, m.b]) {
    const list = history.get(side.team) ?? []
    list.push({ date: m.date, five: side.five, match: index })
    history.set(side.team, list)
  }
  return { gap: ra - rb, low: Math.min(ra, rb), games: Math.min(na, nb) }
})

const different = (a: readonly string[], b: readonly string[]) =>
  a.filter((player) => !b.includes(player)).length
const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000
/** Per match and team: the kind of change it is within the first matches of. */
const state = new Map<string, Type>()
for (const [team, list] of history) {
  let settled: string[] | undefined
  let run = 0
  let since = 0
  for (const [i, now] of list.entries()) {
    const last = list[i - 1]
    run = last && different(now.five, last.five) === 0 ? run + 1 : 1
    const changed = settled ? different(now.five, settled) : 0
    since = changed === 0 ? 0 : since + 1
    if (settled && changed > 0 && since <= FIRST) {
      const old = settled
      const back = list.slice(i, i + 40).find((later) => different(later.five, old) === 0)
      const standIn = back !== undefined && days(now.date, back.date) <= 60
      const type: Type = standIn
        ? 'stand-in'
        : changed >= 3
          ? '3 or more'
          : changed === 2
            ? '2 new players'
            : '1 new player'
      state.set(`${now.match} ${team}`, type)
    }
    // A five counts as settled after 5 matches together, after a change once those have been judged.
    if (run >= (since > 0 ? Math.max(5, FIRST) : 5)) {
      settled = now.five
      since = 0
    }
  }
}

// 3. Logistic fit: rating gap plus one shift per kind of change; ranges from resampling teams.
const rows = matches.flatMap((m, index) => {
  const r = rated[index]
  if (!r || r.games < 15 || r.low < MIN_RATING) return []
  const a = state.get(`${index} ${m.a.team}`)
  const b = state.get(`${index} ${m.b.team}`)
  const shift = TYPES.map((type) => (a === type ? 1 : 0) - (b === type ? 1 : 0))
  const seen = TYPES.map((type) => a === type || b === type)
  return [{ team: m.a.team, x: [r.gap, ...shift].map((v) => v * q), won: m.a.won ? 1 : 0, seen }]
})
type Row = (typeof rows)[number]

function solve(matrix: number[][], right: number[]): number[] {
  const m = matrix.map((row, i) => [...row, right[i] ?? 0])
  const cell = (r: number, c: number) => m[r]?.[c] ?? 0
  for (let i = 0; i < right.length; i++) {
    for (let r = 0; r < right.length; r++) {
      const factor = r === i ? 0 : cell(r, i) / cell(i, i)
      if (factor !== 0) m[r] = (m[r] ?? []).map((v, c) => v - factor * cell(i, c))
    }
  }
  return right.map((_, i) => cell(i, right.length) / cell(i, i))
}
function fitShifts(sample: readonly Row[]): number[] {
  const size = TYPES.length + 1
  let beta: number[] = Array.from({ length: size }, (_, k) => (k === 0 ? 1 : 0))
  for (let round = 0; round < 6; round++) {
    const slope = Array<number>(size).fill(0)
    const curve: number[][] = Array.from({ length: size }, (_, k) =>
      Array.from({ length: size }, (_, l) => (k === l ? 1e-9 : 0)),
    )
    for (const { x, won } of sample) {
      const p = chance(x.reduce((sum, v, k) => sum + v * (beta[k] ?? 0), 0))
      for (const [k, v] of x.entries()) {
        if (v === 0) continue
        slope[k] = (slope[k] ?? 0) + (won - p) * v
        const row = curve[k]
        if (row) for (const [l, w] of x.entries()) row[l] = (row[l] ?? 0) + p * (1 - p) * v * w
      }
    }
    const change = solve(curve, slope)
    beta = beta.map((v, k) => v + (change[k] ?? 0))
  }
  return beta
}

const best = fitShifts(rows)
const byTeam = new Map<string, Row[]>()
for (const row of rows) byTeam.set(row.team, [...(byTeam.get(row.team) ?? []), row])
const teams = [...byTeam.values()]
let seed = 7
const random = () => {
  seed = (seed * 16_807) % 2_147_483_647
  return seed / 2_147_483_647
}
const again = Array.from({ length: 200 }, () =>
  fitShifts(teams.flatMap(() => teams[Math.floor(random() * teams.length)] ?? [])),
)
console.log(
  `${matches.length} matches, ${matches[0]?.date} to ${matches.at(-1)?.date}; ${rows.length} between ` +
    `settled teams rated ${MIN_RATING}+; first ${FIRST} matches after a change`,
)
console.log('| Change | Series | Shift (series Elo) | 95% range | Map points (x 0.67) |')
console.log('| --- | --- | --- | --- | --- |')
for (const [k, type] of TYPES.entries()) {
  const spread = again.map((beta) => beta[k + 1] ?? 0).sort((a, b) => a - b)
  const [low, high] = [spread[5] ?? 0, spread[194] ?? 0]
  const shift = best[k + 1] ?? 0
  const count = rows.filter((row) => row.seen[k]).length
  console.log(
    `| ${type} | ${count} | ${shift.toFixed(0)} | ${low.toFixed(0)} to ${high.toFixed(0)} | ${(shift * 0.67).toFixed(0)} |`,
  )
}
