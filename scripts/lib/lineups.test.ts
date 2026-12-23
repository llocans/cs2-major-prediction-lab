import { describe, expect, it } from 'vitest'
import { eventPageDates, eventPageTeams, ratedFives, standInsFor } from './lineups.ts'

describe('eventPageTeams', () => {
  it('lists who is to play: no coach, no reserve, no empty place', () => {
    const page = `{{TeamParticipants|showplayerinfo=true
|{{Opponent|Team Falcons
|players={{Persons|{{Person|NiKo}}|{{Person|ryu|link=ryu (player)}}|{{Person|}}|{{Person|role=coach|zonic}}
|{{Person|Nikodeon|status=sub|played=false}}|{{Person|jL|played=false}}|{{Person|apEX|role=sub|played=true}}}}
|qualification={{VRS|g}}
}}
}}`
    expect(eventPageTeams(page)).toEqual([
      { name: 'Team Falcons', players: ['NiKo', 'ryu', 'apEX'] },
    ])
  })
})

describe('eventPageDates', () => {
  it('reads full dates only', () => {
    expect(eventPageDates('{{Infobox league|sdate=2027-01-17|edate=2027-01-??}}')).toEqual({
      start: '2027-01-17',
    })
  })
})

describe('standInsFor', () => {
  it('takes the stand-ins of this event only', () => {
    const page = `{{Stand-ins table|
{{Stand-in|id=Anlelele|tournament=[[PGL/2026/Singapore|PGL Major]]}}
{{Stand-in|id=other|tournament=[[PGL/2027/Cluj-Napoca|PGL]]}}
}}`
    expect(standInsFor(page, 'PGL/2026/Singapore')).toEqual(['Anlelele'])
  })
})

describe('ratedFives', () => {
  const row = (date: string, five: string) =>
    `| 1 | 2 | ${date} | Other | L | 1 | - | - | - | - | -1 | ${five} |`

  it('keeps the last five and any that played 3 of the last 10, up to the day', () => {
    const text = [
      row('2027-01-20', 'v, w, x, y, z'),
      row('2026-12-10', 'a, b, c, d, sub'),
      ...Array.from({ length: 3 }, () => row('2026-12-01', 'a, b, c, d, e')),
      row('2026-11-01', 'old, b, c, d, e'),
    ].join('\n')
    expect(ratedFives(text, '2026-12-13')).toEqual([
      ['a', 'b', 'c', 'd', 'sub'],
      ['a', 'b', 'c', 'd', 'e'],
    ])
  })
})
