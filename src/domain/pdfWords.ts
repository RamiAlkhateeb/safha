// The words on a page of a PDF, put together from where each letter is drawn: what is under a finger, and what lies from
// one word to another. The file itself only says "this letter here", in any order, and often without spaces. Pure: no
// DOM, no PDF library (src/import/pdf.ts reads the letters).
import type { Dir, PdfBox } from './types'

/** A letter as it is drawn, or a few drawn as one (لا). In points, from the page's top left corner */
export interface PdfLetter {
  t: string
  x0: number
  x1: number
  /** The line it stands on */
  y: number
  size: number
  /** How far its font goes above and below that line, in points */
  up: number
  down: number
}

interface Line {
  x0: number
  x1: number
  y: number
  top: number
  bottom: number
  dir: Dir
}

interface Word {
  x0: number
  x1: number
  line: Line
  t: string
}

export interface PdfWords {
  /** In reading order */
  words: readonly Word[]
  /** The file names its letters as they are, so what they say can be copied */
  sound: boolean
  w: number
  h: number
}

const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/
const LTR = /[A-Za-z\u00c0-\u024f\d\u0660-\u0669\u06f0-\u06f9]/
const MARK = /^\p{M}+$/u
const isSpace = (l: PdfLetter) => !l.t.trim()
/** A vowel sign, or a letter's dots when the font keeps them apart: over or under a letter, and no part of the line */
const isSign = (l: PdfLetter) => !isSpace(l) && (MARK.test(plain(l.t)) || l.x1 - l.x0 < 0.02 * l.size)

/** Letters kept by their shape in the word (ﻜ) become themselves, and the lengthening dash goes */
const plain = (t: string) => t.replace(/[\ufb50-\ufdff\ufe70-\ufefc]/g, (c) => c.normalize('NFKC').replace(/^ /, '')).replace(/\u0640/g, '')

const dirIn = (letters: readonly PdfLetter[], otherwise: Dir): Dir => {
  let n = 0
  for (const { t } of letters) n += RTL.test(t) && !/\d|[\u0660-\u0669\u06f0-\u06f9]/.test(t) ? 1 : /[A-Za-z\u00c0-\u024f]/.test(t) ? -1 : 0
  return n ? (n > 0 ? 'rtl' : 'ltr') : otherwise
}

/** Things listed from the right, with what reads from the left inside them (numbers, English) turned back */
function fromRight<T>(items: T[], text: (x: T) => string): T[] {
  const ltr = (x: T) => LTR.test(text(x)) && !(RTL.test(text(x)) && !/[\d\u0660-\u0669\u06f0-\u06f9]/.test(text(x)))
  const out: T[] = []
  for (let i = 0; i < items.length; ) {
    let end = i
    if (ltr(items[i])) for (let k = i; k < items.length && !(RTL.test(text(items[k])) && !ltr(items[k])); k++) if (ltr(items[k])) end = k
    out.push(...items.slice(i, end + 1).reverse())
    i = end + 1
  }
  return out
}

/** What a word says. `signs`: the vowel signs and dots drawn on their own, by the letter each belongs to */
function spell(letters: PdfLetter[], dir: Dir, signs: ReadonlyMap<PdfLetter, string>): string {
  const inOrder = dir === 'ltr' ? [...letters].sort((a, b) => a.x0 - b.x0) : fromRight([...letters].sort((a, b) => b.x1 - a.x1), (l) => l.t)
  return plain(inOrder.map((l) => l.t + (signs.get(l) ?? '')).join('')).normalize('NFC')
}

/**
 * Whether the letters are what the file says they are. It can name them wrong though it draws them right: old Arabic
 * files call them Latin letters with accents (ÇáÓáÇã), and some new ones leave out the names of a few
 */
function soundNames(letters: readonly PdfLetter[]): boolean {
  const text = letters.map((l) => l.t.trim()).join('')
  const count = (what: RegExp) => text.match(what)?.length ?? 0
  return !count(/[\p{Cc}\ufffd]/gu) && count(/[\u0080-\u00ff]/g) * 2 <= count(/\p{L}/gu)
}

const overlap = (a: Line, b: Line) => a.x0 < b.x1 && b.x0 < a.x1

/** The page's words, from its letters in the order the file draws them */
export function pdfWords(letters: readonly PdfLetter[], w: number, h: number, dir: Dir): PdfWords {
  // letters standing at about the same height, in the order the file comes to them
  const rows: { y: number; size: number; letters: PdfLetter[] }[] = []
  for (const l of letters) {
    if (isSign(l) || !(l.size > 0) || l.x1 < 0 || l.x0 > w || l.y < 0 || l.y - l.size > h) continue
    let row: (typeof rows)[number] | undefined
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i]
      if (Math.abs(l.y - r.y) < 0.5 * Math.max(l.size, r.size) && (!row || Math.abs(l.y - r.y) < Math.abs(l.y - row.y))) row = r
    }
    if (!row) rows.push((row = { y: l.y, size: l.size, letters: [] }))
    row.letters.push(l)
  }

  const at = new Map(letters.map((l, i) => [l, i]))
  // A sign is drawn right after its letter, or right before it when the file draws Arabic from left to right. Where it
  // is does not tell: it can be a little over the next letter
  const signs = new Map<PdfLetter, string>()
  letters.forEach((sign, i) => {
    if (!isSign(sign)) return
    const next = (step: 1 | -1) => {
      let k = i + step
      while (letters[k] && isSign(letters[k])) k += step
      return letters[k] && !isSpace(letters[k]) ? letters[k] : undefined
    }
    const [before, after] = [next(-1), next(1)]
    const on = before && after ? (RTL.test(after.t) && after.x0 > before.x0 ? after : before) : (before ?? after)
    if (on) signs.set(on, (signs.get(on) ?? '') + sign.t)
  })
  const pageDir = dirIn(letters, dir)
  const lines: { first: number; row: object; line: Line; words: Word[] }[] = []
  for (const row of rows) {
    const all = row.letters.sort((a, b) => a.x0 - b.x0 || at.get(a)! - at.get(b)!)
    // a wide gap is the space between two columns, or two cells of a table, if not a line spread to fill its width
    const parts: PdfLetter[][] = []
    let end = -Infinity
    for (const l of all) {
      if (l.x0 - end > l.size) parts.push([])
      parts[parts.length - 1].push(l)
      end = Math.max(end, l.x1)
    }
    for (const part of parts) {
      const seen = part.filter((l) => !isSpace(l))
      if (!seen.length) continue
      const gaps: number[] = []
      seen.reduce((e, l) => (gaps.push(Math.max(0, l.x0 - e)), Math.max(e, l.x1)), seen[0].x1)
      // spread-out letters are still one word
      const usual = gaps.sort((a, b) => a - b)[gaps.length >> 1]
      const groups: PdfLetter[][] = []
      let space: PdfLetter | undefined
      end = -Infinity
      for (const l of part) {
        if (isSpace(l)) {
          if (!space || l.x1 > space.x1) space = l
          continue
        }
        // a space drawn under the letters beside it is no space
        const apart = space && Math.min(space.x1, l.x0) - Math.max(space.x0, end) > 0.08 * l.size
        if (!groups.length || apart || l.x0 - end > Math.max(0.2 * l.size, 2 * usual)) groups.push([])
        groups[groups.length - 1].push(l)
        space = undefined
        end = Math.max(end, l.x1)
      }
      const lineDir = dirIn(seen, pageDir)
      const big = seen.reduce((a, l) => (l.size > a.size ? l : a))
      const line: Line = {
        x0: Math.min(...seen.map((l) => l.x0)),
        x1: Math.max(...seen.map((l) => l.x1)),
        y: big.y,
        top: big.y - Math.max(...seen.map((l) => l.up)),
        bottom: big.y + Math.max(...seen.map((l) => l.down)),
        dir: lineDir,
      }
      const words = groups.map((g): Word => ({ x0: Math.min(...g.map((l) => l.x0)), x1: Math.max(...g.map((l) => l.x1)), line, t: spell(g, lineDir, signs) }))
      if (lineDir === 'rtl') words.reverse()
      lines.push({ first: Math.min(...seen.map((l) => at.get(l)!)), row, line, words })
    }
  }

  // The file usually draws the lines in the order they are read, column after column; one that jumps about is read down
  lines.sort((a, b) => a.first - b.first)
  // parts drawn one after the other at the same height are read across, whichever the file drew first
  for (let i = 0; i < lines.length; ) {
    let n = 1
    while (lines[i + n]?.row === lines[i].row) n++
    lines.splice(i, n, ...lines.slice(i, i + n).sort((a, b) => (pageDir === 'rtl' ? b.line.x0 - a.line.x0 : a.line.x0 - b.line.x0)))
    i += n
  }
  const jumps = lines.filter((l, i) => i > 0 && l.line.y < lines[i - 1].line.y && overlap(l.line, lines[i - 1].line)).length
  if (jumps > Math.max(2, lines.length / 10)) lines.sort((a, b) => a.line.y - b.line.y || (pageDir === 'rtl' ? b.line.x0 - a.line.x0 : a.line.x0 - b.line.x0))

  // a line's colour stops where its neighbour's starts
  const down = lines.map((l) => l.line).sort((a, b) => a.y - b.y)
  down.forEach((a, i) => {
    for (const b of down.slice(i + 1)) {
      if (b.top >= a.bottom) continue
      if (!overlap(a, b) || b.y - a.y < 1) continue
      const between = a.y + 0.3 * (b.y - a.y)
      a.bottom = Math.min(a.bottom, between)
      b.top = Math.max(b.top, between)
    }
  })
  return { words: lines.flatMap((l) => l.words), sound: soundNames(letters), w, h }
}

const away = (v: number, from: number, to: number) => Math.max(0, from - v, v - to)

/** The word at a place on the page (fractions of its size), or a finger's width from it; -1 when there is none */
export function wordAt({ words, w, h }: PdfWords, x: number, y: number, reach: number): number {
  let best = -1
  let least = reach * w
  words.forEach((word, i) => {
    const d = Math.hypot(away(x * w, word.x0, word.x1), away(y * h, word.line.top, word.line.bottom))
    if (d <= least && (d < least || best < 0)) [best, least] = [i, d]
  })
  return best
}

/** The word a selection reaches when it is drawn to this place, which may be past the end of a line or between two */
export function wordNear({ words, w, h }: PdfWords, x: number, y: number): number {
  const [px, py] = [x * w, y * h]
  const lines = [...new Set(words.map((word) => word.line))]
  const nearest = (among: Line[], far: (l: Line) => number) => among.reduce<Line | undefined>((a, l) => (!a || far(l) < far(a) ? l : a), undefined)
  const dy = (l: Line) => away(py, l.top, l.bottom)
  const dx = (l: Line) => away(px, l.x0, l.x1)
  // the nearest line in height, among those of the column the finger is in: a last line can be short of it
  const inColumn = nearest(lines.filter((l) => dx(l) === 0), dy)
  const line = nearest(inColumn ? lines.filter((l) => overlap(l, inColumn)) : lines, (l) => dy(l) * 20 + dx(l))
  let best = -1
  words.forEach((word, i) => {
    if (word.line === line && (best < 0 || away(px, word.x0, word.x1) < away(px, words[best].x0, words[best].x1))) best = i
  })
  return best
}

const round = (n: number) => Math.round(n * 1e4) / 1e4

/**
 * From one word to another, whichever comes first: a box to each line, in fractions of the page, and what it says, or
 * nothing when the file's word for it can't be taken
 */
export function wordsBetween({ words, sound, w, h }: PdfWords, a: number, b: number): { s: number; e: number; boxes: PdfBox[]; text: string } {
  const [s, e] = [Math.min(a, b), Math.max(a, b) + 1]
  const byLine = new Map<Line, Word[]>()
  for (const word of words.slice(s, e)) byLine.set(word.line, [...(byLine.get(word.line) ?? []), word])
  const boxes = [...byLine].map(([line, on]): PdfBox => {
    const x0 = Math.min(...on.map((word) => word.x0))
    return [round(x0 / w), round(line.top / h), round((Math.max(...on.map((word) => word.x1)) - x0) / w), round((line.bottom - line.top) / h)]
  })
  const text = [...byLine].map(([line, on]) => (line.dir === 'rtl' ? fromRight(on, (word) => word.t) : on).map((word) => word.t).join(' ')).join(' ')
  // the last is for signs of a font's own, as Word's bullets are
  return { s, e, boxes, text: sound && !/[\ue000-\uf8ff]/.test(text) ? text : '' }
}

/** The part of a page shown for a highlight, in a list: its first lines, with a little room, less than a space between words */
export function passageOf(boxes: readonly PdfBox[]): PdfBox {
  const lines = boxes.slice(0, 4)
  const [x0, y0] = [Math.min(...lines.map((b) => b[0])) - 0.004, Math.min(...lines.map((b) => b[1])) - 0.15 * lines[0][3]]
  const [x1, y1] = [Math.max(...lines.map((b) => b[0] + b[2])) + 0.004, Math.max(...lines.map((b) => b[1] + b[3])) + 0.15 * lines[0][3]]
  const [x, y] = [Math.max(0, x0), Math.max(0, y0)]
  return [x, y, Math.min(1, x1) - x, Math.min(1, y1) - y]
}

export const inBoxes = (boxes: readonly PdfBox[], x: number, y: number): boolean => boxes.some(([bx, by, bw, bh]) => x >= bx && x <= bx + bw && y >= by && y <= by + bh)
