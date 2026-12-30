// Reading aloud: a chapter's text cut into what is said at a time. Short pieces, because some browsers stop a long one
// midway, and because pausing goes back to the start of the piece.

/** Offsets in the chapter's text */
export interface Piece {
  s: number
  e: number
}

const LONGEST = 220
const SAID = /[\p{L}\p{N}]/u

/**
 * Cuts text[from, to) at the ends of sentences and at `breaks` (where a paragraph, line of verse or cell starts, which
 * the text alone does not show). A longer sentence is cut at a comma, else at a space. Pieces with nothing to say are
 * left out.
 */
export function pieces(text: string, breaks: readonly number[], from: number, to: number): Piece[] {
  const out: Piece[] = []
  const add = (s: number, e: number) => {
    while (s < e && /\s/.test(text[s])) s++
    while (e > s && /\s/.test(text[e - 1])) e--
    while (e - s > LONGEST) {
      const part = text.slice(s, s + LONGEST)
      const comma = Math.max(part.lastIndexOf('،'), part.lastIndexOf(','), part.lastIndexOf('؛'))
      const space = part.search(/\s\S*$/)
      const cut = comma > LONGEST / 3 ? comma + 1 : space > 0 ? space + 1 : LONGEST
      out.push({ s, e: s + cut })
      s += cut
    }
    if (e > s) out.push({ s, e })
  }
  const starts = new Set(breaks)
  let s = from
  for (let i = from; i < to; i++) {
    if (i > s && starts.has(i)) {
      add(s, i)
      s = i
    }
    // an end mark counts before a space or the end: not in "3.5"
    if (/[.!?؟…\n]/.test(text[i]) && (i + 1 >= to || /[\s»"”)]/.test(text[i + 1]) || starts.has(i + 1))) {
      let e = i + 1
      while (e < to && /[»"”)]/.test(text[e]) && !starts.has(e)) e++
      add(s, e)
      s = e
      i = e - 1
    }
  }
  add(s, to)
  return out.filter((p) => SAID.test(text.slice(p.s, p.e)))
}

export const RATES = [0.75, 1, 1.25, 1.5] as const
/** "×١٫٢٥" */
export const rateName = (rate: number): string => `×${new Intl.NumberFormat('ar-u-nu-arab').format(rate)}`

export interface VoiceLike {
  lang: string
  localService: boolean
  default: boolean
}

/** A voice of the device for a language. Voices that send the text to a server are not used: a book stays on the device */
export function pickVoice<V extends VoiceLike>(voices: readonly V[], lang: string): V | undefined {
  const base = lang.toLowerCase().split(/[-_]/)[0]
  const own = voices.filter((v) => v.localService && v.lang.toLowerCase().split(/[-_]/)[0] === base)
  return own.find((v) => v.default) ?? own[0]
}
