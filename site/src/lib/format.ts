export function pct(p: number, digits = 0): string {
  if (p > 0 && p < 0.005 && digits === 0) return '<1%'
  if (p < 1 && p > 0.995 && digits === 0) return '>99%'
  return `${(p * 100).toFixed(digits)}%`
}

export function shortDate(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T12:00:00Z`)
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

/**
 * False when a W-L record already rules out a flawless outcome: "3-0" needs no losses yet, "0-3" no
 * wins. Its chance is then exactly 0 and shown as "–", not as a prediction.
 */
export function outcomeOpen(record: string, outcome: '3-0' | '0-3'): boolean {
  const [wins = 0, losses = 0] = record.split('-').map(Number)
  return outcome === '3-0' ? losses === 0 : wins === 0
}

/** Where a W-L record leaves a team in a Swiss stage: through, out, or still playing. */
export function recordStatus(
  record: string,
  winsToAdvance: number,
  lossesToEliminate: number,
): 'advanced' | 'eliminated' | 'playing' {
  const [wins = 0, losses = 0] = record.split('-').map(Number)
  if (wins >= winsToAdvance) return 'advanced'
  if (losses >= lossesToEliminate) return 'eliminated'
  return 'playing'
}

/**
 * A round's name in a single-elimination stage: Final, Semifinals, Quarterfinals, counted from the
 * end; earlier rounds keep their number. With a third-place decider the last round holds it too.
 */
export function playoffRoundName(round: number, rounds: number, thirdPlace = false): string {
  const fromEnd = rounds - round
  if (fromEnd === 0) return thirdPlace ? 'Final and third place' : 'Final'
  if (fromEnd === 1) return 'Semifinals'
  if (fromEnd === 2) return 'Quarterfinals'
  return `Round ${round}`
}

/** "1st", "2nd", "3rd", "4th", "11th". */
export function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'}`
}

const zoneDay = (date: Date, timeZone?: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(date)

/**
 * A kickoff in the visitor's time zone (or `timeZone`): "Today 11:00", "Tomorrow 14:00",
 * "Fri 14:00" within the week, else "Dec 18 14:00".
 */
export function kickoffLabel(iso: string, now: Date, timeZone?: string): string {
  const at = new Date(iso)
  const time = at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone })
  const days = Math.round(
    (Date.parse(zoneDay(at, timeZone)) - Date.parse(zoneDay(now, timeZone))) / 86_400_000,
  )
  if (days === 0) return `Today ${time}`
  if (days === 1) return `Tomorrow ${time}`
  if (days > 1 && days < 7) {
    return `${at.toLocaleDateString('en-GB', { weekday: 'short', timeZone })} ${time}`
  }
  const day = at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone })
  return `${day} ${time}`
}

/** The visitor's (or `timeZone`'s) offset from UTC on `now`, e.g. "UTC+2", "UTC-3:30", "UTC". */
export function zoneLabel(now: Date, timeZone?: string): string {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
    .formatToParts(now)
    .find((p) => p.type === 'timeZoneName')?.value
  return (name ?? 'GMT').replace('GMT', 'UTC').replace(/^UTC[+-]0$/, 'UTC')
}
