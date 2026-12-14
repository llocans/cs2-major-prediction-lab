/**
 * An event's name in two parts for a two-line heading: the series ("PGL Major") and the edition,
 * place and year ("Singapore 2026"). Read from the name itself, never invented: the edition starts
 * at the city when the name holds it, else it is the last two words ("Winter 2027").
 */
export interface NameLines {
  series: string
  edition: string
}

export function nameLines(name: string, city: string): NameLines {
  const words = name.trim().split(/\s+/)
  const at = words.findIndex((word) => word.toLowerCase() === city.toLowerCase())
  const cut = at > 0 ? at : Math.max(1, words.length - 2)
  if (words.length < 2) return { series: '', edition: name }
  return { series: words.slice(0, cut).join(' '), edition: words.slice(cut).join(' ') }
}
