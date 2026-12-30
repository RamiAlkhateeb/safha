// Setting a quote on a picture: which words go on which line, and how large. Pure: the caller measures the text.

/** Width of a line of text at size 1; at another size it is that many times wider */
export type Measure = (text: string) => number

/** Breaks a text into lines no wider than `width`; a word longer than a line is broken */
export function wrap(text: string, width: number, measure: Measure): string[] {
  const lines: string[] = []
  let line = ''
  for (let word of text.split(/\s+/).filter(Boolean)) {
    if (line && measure(`${line} ${word}`) <= width) {
      line += ` ${word}`
      continue
    }
    if (line) lines.push(line)
    while (measure(word) > width && word.length > 1) {
      let n = word.length - 1
      while (n > 1 && measure(word.slice(0, n)) > width) n--
      lines.push(word.slice(0, n))
      word = word.slice(n)
    }
    line = word
  }
  if (line) lines.push(line)
  return lines
}

/** The largest size, between two, at which the text fits the box; at the smallest, what does not fit is left out ("…") */
export function fit(
  text: string,
  box: { width: number; height: number },
  { max, min, leading }: { max: number; min: number; leading: number },
  measure: Measure,
): { size: number; lines: string[] } {
  for (let size = max; size > min; size -= 2) {
    const lines = wrap(text, box.width / size, measure)
    if (lines.length * size * leading <= box.height) return { size, lines }
  }
  const lines = wrap(text, box.width / min, measure)
  const room = Math.max(1, Math.floor(box.height / (min * leading)))
  if (lines.length <= room) return { size: min, lines }
  const kept = lines.slice(0, room)
  kept[room - 1] = `${kept[room - 1].replace(/\s*\S*$/, '') || kept[room - 1].slice(0, -1)}…`
  return { size: min, lines: kept }
}
