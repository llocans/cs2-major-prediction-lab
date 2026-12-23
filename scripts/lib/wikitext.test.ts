import { describe, expect, it } from 'vitest'
import { MatchResult } from '../../data/schemas/index.ts'
import {
  readBracketPage,
  readKickoffs,
  roundKickoffs,
  UnknownMapError,
} from './liquipedia-results.ts'
import { matchWinner, parseBracketMatches, parseKickoff } from './wikitext.ts'

// Shape of a Liquipedia Bracket/4 template with a third-place match (trimmed).
const text = `{{Bracket|Bracket/4|id=abc
|R1M1={{Match
	|opponent1={{TeamOpponent|vit}}|opponent2={{TeamOpponent|navi}}
	|finished=true
	|map1={{Map|map=Inferno|finished=true|t1firstside=ct|t1t=7|t1ct=6|t2t=5|t2ct=5}}
	|map2={{Map|map=Nuke|finished=true|t1t=6|t1ct=7|t2t=4|t2ct=3|o1t1t=3|o1t1ct=1|o1t2t=1|o1t2ct=1}}
	|map3={{Map|map=Mirage|finished=skip}}
	}}
|R1M2={{Match
	|opponent1={{TeamOpponent|mouz}}|opponent2={{TeamOpponent|spirit}}
	|map1={{Map|map=Dust II|finished=true|t1t=3|t1ct=2|t2t=9|t2ct=4}}
	|map2={{Map|map=Ancient}}
	|map3={{Map|map=}}
	}}
|R2M1={{Match
	|opponent1={{TeamOpponent|vit}}|opponent2={{TeamOpponent|}}
	|map1={{Map|map=}}|map2={{Map|map=}}|map3={{Map|map=}}|map4={{Map|map=}}|map5={{Map|map=}}
	}}
|RxMTP={{Match
	|opponent1={{TeamOpponent|navi}}|opponent2={{TeamOpponent|mouz}}
	|map1={{Map|map=}}|map2={{Map|map=}}|map3={{Map|map=}}
	}}
}}`

describe('parseBracketMatches', () => {
  const matches = parseBracketMatches(text)

  it('reads rounds, positions and the third-place match, skipping TBD slots', () => {
    expect(
      matches.map(
        (m) => `${m.round}.${m.index}${m.thirdPlace ? 'tp' : ''} ${m.opponent1}-${m.opponent2}`,
      ),
    ).toEqual(['1.0 vit-navi', '1.1 mouz-spirit', '2.0tp navi-mouz'])
  })

  it('reads map slots and finished maps', () => {
    const [first, second, third] = matches
    expect(first?.mapSlots).toBe(3)
    expect(first?.finished).toBe(true)
    expect(first && matchWinner(first)).toBe(1)
    expect(second?.maps).toHaveLength(1)
    expect(second?.finished).toBe(false)
    expect(third?.mapSlots).toBe(3)
  })

  it('reads regulation rounds per side and the first side; overtime only in the totals', () => {
    const [inferno, nuke] = matches[0]?.maps ?? []
    expect(inferno?.sides).toEqual({ ct1: 6, t1: 7, ct2: 5, t2: 5, firstSide1: 'ct' })
    expect(nuke).toMatchObject({ score1: 17, score2: 9, sides: { ct1: 7, t1: 6, ct2: 3, t2: 4 } })
    expect(nuke?.sides?.firstSide1).toBeUndefined()
  })

  it('reads the decider from the last map slot, also when a 2-0 skipped it', () => {
    const [first, second, third] = matches
    expect(first?.decider).toBe('Mirage')
    expect(second?.decider).toBeUndefined()
    expect(third?.decider).toBeUndefined()
  })
})

describe('readBracketPage', () => {
  const source = { name: 'test', retrievedAt: '2026-12-10' }
  const { results, skipped } = readBracketPage(text, {
    idPrefix: '',
    stageId: 'playoffs',
    resolveTeam: (name) => name,
    resolveMap: (name) => name.toLowerCase().replace(' ', ''),
    source,
  })

  it('returns finished matches only, with formats from the map slots', () => {
    expect(results.map((r) => `${r.id} ${r.format} ${r.winner}`)).toEqual([
      'playoffs-r1-navi-vit bo3 vit',
    ])
    expect(results[0]?.decider).toBe('mirage')
    expect(MatchResult.safeParse(results[0]).success).toBe(true)
    expect(MatchResult.safeParse({ ...results[0], decider: 'inferno' }).success).toBe(false)
    expect(results[0]?.maps.map((m) => `${m.map} ${m.scoreA}-${m.scoreB}`)).toEqual([
      'inferno 13-10',
      'nuke 17-9',
    ])
    expect(results[0]?.maps[0]?.sides).toEqual({ aCt: 6, aT: 7, bCt: 5, bT: 5, aFirstSide: 'ct' })
    expect(skipped).toEqual([])
  })

  it('logs the result without a decider whose name is not a pool map', () => {
    const lenient = readBracketPage(text, {
      idPrefix: '',
      stageId: 'playoffs',
      resolveTeam: (name) => name,
      resolveMap: (name) => {
        if (name === 'Mirage') throw new UnknownMapError(name)
        return name.toLowerCase().replace(' ', '')
      },
      source,
    })
    expect(lenient.results).toHaveLength(1)
    expect(lenient.results[0]?.decider).toBeUndefined()
  })

  it('lets any other map lookup failure through (a bug, not an unknown map)', () => {
    const broken = () =>
      readBracketPage(text, {
        idPrefix: '',
        stageId: 'playoffs',
        resolveTeam: (name) => name,
        resolveMap: (name) => {
          if (name === 'Mirage') throw new TypeError('lookup broke')
          return name.toLowerCase().replace(' ', '')
        },
        source,
      })
    expect(broken).toThrow(TypeError)
  })

  it('reports a match marked finished whose maps decide nothing, and ignores TBD opponents', () => {
    const page = `{{Bracket|Bracket/4|id=y
|R1M1={{Match|opponent1={{TeamOpponent|vit}}|opponent2={{TeamOpponent|navi}}|finished=true
|map1={{Map|map=Inferno|finished=true|t1t=7|t1ct=6|t2t=5|t2ct=5}}
|map2={{Map|map=}}|map3={{Map|map=}}
}}
|R1M2={{Match|opponent1={{TeamOpponent|TBD}}|opponent2={{TeamOpponent|spirit}}
|map1={{Map|map=}}|map2={{Map|map=}}|map3={{Map|map=}}
}}
}}`
    const read = readBracketPage(page, {
      idPrefix: '',
      stageId: 'playoffs',
      resolveTeam: (name) => name,
      resolveMap: (name) => name.toLowerCase(),
      source,
    })
    expect(read.results).toEqual([])
    expect(read.skipped).toEqual(['vit v navi: marked finished but its maps decide no winner'])
    expect(parseBracketMatches(page).map((m) => m.opponent1)).toEqual(['vit'])
  })
})

describe('parseTeamLogoLines', () => {
  it('reads light and dark logo files, or one file for both themes', async () => {
    const { parseTeamLogoLines } = await import('./wikitext.ts')
    const text = [
      'nip=<span class="team-template-team-short"><span class="team-template-image-icon team-template-lightmode">[[File:Ninjas in Pyjamas 2021 lightmode.png|100x50px|link=Ninjas in Pyjamas|Ninjas in Pyjamas]]</span><span class="team-template-image-icon team-template-darkmode">[[File:Ninjas in Pyjamas 2021 darkmode.png|100x50px|link=Ninjas in Pyjamas|Ninjas in Pyjamas]]</span> <span class="team-template-text">[[Ninjas in Pyjamas|NIP]]</span></span>',
      'parivision=<span class="team-template-team-short"><span class="team-template-image-icon">[[File:PARIVISION allmode.png|100x50px|link=PARIVISION|PARIVISION]]</span> <span class="team-template-text">[[PARIVISION|PV]]</span></span>',
      'same=<span class="team-template-image-icon team-template-lightmode">[[File:X.png|100x50px]]</span><span class="team-template-image-icon team-template-darkmode">[[File:X.png|100x50px]]</span>',
      'broken=<span class="error">unknown team</span>',
    ].join('\n')
    const result = parseTeamLogoLines(text)
    expect(result.get('nip')).toEqual({
      light: 'Ninjas in Pyjamas 2021 lightmode.png',
      dark: 'Ninjas in Pyjamas 2021 darkmode.png',
    })
    expect(result.get('parivision')).toEqual({
      light: 'PARIVISION allmode.png',
    })
    expect(result.get('same')).toEqual({ light: 'X.png' })
    expect(result.has('broken')).toBe(false)
  })
})

describe('parseTeamShortLines', () => {
  it('reads the short name from the last non-file link of each line', async () => {
    const { parseTeamShortLines } = await import('./wikitext.ts')
    const text = [
      'nip=[[File:NiP lightmode.png|100x50px|link=Ninjas in Pyjamas|Ninjas in Pyjamas]][[File:NiP darkmode.png|link=Ninjas in Pyjamas|Ninjas in Pyjamas]] [[Ninjas in Pyjamas|NIP]]',
      'lynn-vision=<span>[[File:LVG allmode.png|100x50px|link=Lynn Vision Gaming|Lynn Vision Gaming]] [[Lynn Vision Gaming|LVG]]</span>',
      'broken=<span class="error">unknown team</span>',
    ].join('\n')
    const result = parseTeamShortLines(text)
    expect(result.get('nip')).toEqual({ page: 'Ninjas in Pyjamas', short: 'NIP' })
    expect(result.get('lynn-vision')).toEqual({ page: 'Lynn Vision Gaming', short: 'LVG' })
    expect(result.has('broken')).toBe(false)
  })
})

describe('parseKickoff', () => {
  it('converts the page time and its zone to UTC', () => {
    expect(parseKickoff('December 1, 2026 - 16:20 {{Abbr/SGT}}')).toBe('2026-12-01T08:20:00Z')
    expect(parseKickoff('June 3, 2026 - 00:30 {{Abbr/CEST}}')).toBe('2026-06-02T22:30:00Z')
  })

  it('gives no kickoff without a time or with an unknown zone', () => {
    expect(parseKickoff('December 1, 2026')).toBeUndefined()
    expect(parseKickoff('December 1, 2026 - 16:20')).toBeUndefined()
    expect(parseKickoff('December 1, 2026 - 16:20 {{Abbr/XYZ}}')).toBeUndefined()
    expect(parseKickoff(undefined)).toBeUndefined()
  })
})

describe('readKickoffs', () => {
  // Shape of a Swiss Matchlist on the PGL Singapore Stage 2 page (trimmed).
  const swiss = `{{Matchlist|id=x|matchsection=Round 5
|{{Match
	|opponent1={{TeamOpponent|100t}}|opponent2={{TeamOpponent|fq}}
	|date=December 1, 2026 - 16:20 {{Abbr/SGT}} |finished=
	|map1={{Map|map=Cache|finished=}}|map2={{Map|map=Dust II|finished=}}|map3={{Map|map=Ancient|finished=}}
	}}
|{{Match
	|opponent1={{TeamOpponent|mongolz}}|opponent2={{TeamOpponent|navi}}
	|date=December 1, 2026 - 19:00 {{Abbr/SGT}} |finished=
	|map1={{Map|map=}}|map2={{Map|map=}}|map3={{Map|map=}}
	}}
|{{Match
	|opponent1={{TeamOpponent|nemiga}}|opponent2={{TeamOpponent|mibr}}
	|date=December 1, 2026 |finished=
	|map1={{Map|map=}}|map2={{Map|map=}}|map3={{Map|map=}}
	}}
}}`

  it("reads each match's kickoff with its round, leaving out matches without a time", () => {
    expect(readKickoffs(swiss, 'swiss', (name) => name)).toEqual([
      { round: 5, teamA: '100t', teamB: 'fq', startsAt: '2026-12-01T08:20:00Z' },
      { round: 5, teamA: 'mongolz', teamB: 'navi', startsAt: '2026-12-01T11:00:00Z' },
    ])
  })

  it('gives one Swiss round its kickoffs by pair, in either team order', () => {
    const round5 = roundKickoffs(swiss, 'swiss', 5, (name) => name)
    expect(round5.get('mongolz|navi')).toBe('2026-12-01T11:00:00Z')
    expect(round5.size).toBe(2)
    expect(roundKickoffs(swiss, 'swiss', 4, (name) => name).size).toBe(0)
  })

  it('reads bracket kickoffs and skips TBD opponents', () => {
    const bracket = text
      .replace(
        '|opponent1={{TeamOpponent|vit}}|opponent2={{TeamOpponent|}}',
        '|opponent1={{TeamOpponent|vit}}|opponent2={{TeamOpponent|}}|date=December 13, 2026 - 18:00 {{Abbr/SGT}}',
      )
      .replace(
        '|opponent1={{TeamOpponent|mouz}}|opponent2={{TeamOpponent|spirit}}',
        '|opponent1={{TeamOpponent|mouz}}|opponent2={{TeamOpponent|spirit}}|date=December 11, 2026 - 13:00 {{Abbr/SGT}}',
      )
    expect(readKickoffs(bracket, 'single-elimination', (name) => name)).toEqual([
      { round: 1, teamA: 'mouz', teamB: 'spirit', startsAt: '2026-12-11T05:00:00Z' },
    ])
  })
})
