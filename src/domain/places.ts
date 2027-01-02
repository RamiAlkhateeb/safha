// Finds marks again after a free book was edited. A mark is a chapter's number and a count of letters from its start, so
// text put in or taken out before it would leave it on other words. It also keeps its own words, and a highlight the
// letters around it: with these it is looked for in the text as it is now. Only letters and digits are compared, so
// vowel signs, spaces and punctuation can change freely.

/** A chapter as the reader counts it: its title, then its text */
export interface ChapterText {
  title: string
  text: string
}

export interface Passage {
  ch: number
  chTitle: string
  s: number
  /** None for a page, which is known by its first words */
  e?: number
  /** Its words */
  text: string
  /** The letters before and after it, which tell one «الملك» from another */
  near?: [string, string]
}

/** The whole book, chapter by chapter; a chapter's text is only asked for when it is searched */
export interface BookText {
  titles: readonly string[]
  text: (ch: number) => string
}

/** How much of the text around a highlight is kept with it, on each side */
const AROUND = 40
/** Enough letters to know a passage by, wherever it is in the book */
const LONG = 20
/** Letters an edited passage's ends are looked for by */
const ANCHOR = 12

export const around = (text: string, s: number, e: number): [string, string] => [text.slice(Math.max(0, s - AROUND), s), text.slice(e, e + AROUND)]

/** A highlight whose words are no longer in the book: it stays in the lists, and is not painted */
export const isLost = (h: { s: number; e: number }): boolean => h.e <= h.s
export const LOST = 'عُدّل نصّ الكتاب، ولم تعد هذه الكلمات فيه.'

interface Letters {
  raw: string
  all: string
  /** Where each of them is in `raw` */
  at: number[]
}

const LETTER = /[\p{L}\p{N}]/u
const isLetter = (c: string | undefined) => !!c && LETTER.test(c)

/** Is there no letter between these two? */
const inPlace = (raw: string, from: number, to: number) => from <= to && !LETTER.test(raw.slice(from, to))

function lettersOf(raw: string): Letters {
  const at: number[] = []
  let all = ''
  for (let i = 0; i < raw.length; i++) {
    // the long stroke inside a word is a letter to Unicode, but only stretches it
    if (raw[i] === 'ـ' || !isLetter(raw[i])) continue
    all += raw[i]
    at.push(i)
  }
  return { raw, all, at }
}

function* places(all: string, part: string) {
  if (part) for (let i = all.indexOf(part); i >= 0; i = all.indexOf(part, i + 1)) yield i
}

/** How many letters two texts share, from their ends (`back`) or their starts */
function shared(a: string, b: string, back: boolean): number {
  const max = Math.min(a.length, b.length)
  let n = 0
  while (n < max && (back ? a[a.length - 1 - n] === b[b.length - 1 - n] : a[n] === b[n])) n++
  return n
}

/** 0..1: how much of two texts is the same, by their pairs of letters */
function alike(a: string, b: string): number {
  const pairs = new Map<string, number>()
  for (let i = 1; i < a.length; i++) pairs.set(a.slice(i - 1, i + 1), (pairs.get(a.slice(i - 1, i + 1)) ?? 0) + 1)
  let both = 0
  for (let i = 1; i < b.length; i++) {
    const left = pairs.get(b.slice(i - 1, i + 1)) ?? 0
    if (left) both++
    if (left) pairs.set(b.slice(i - 1, i + 1), left - 1)
  }
  return a.length + b.length > 2 ? (2 * both) / (a.length + b.length - 2) : 0
}

/** Looks for passages in one book, whose chapters it reads once */
export function finder(book: BookText) {
  const read = new Map<number, Letters>()
  const chapter = (ch: number) => {
    let c = read.get(ch)
    if (!c) read.set(ch, (c = lettersOf(book.text(ch))))
    return c
  }

  /** Chapters of that title, else the one in its place: the title was changed */
  const homes = ({ ch, chTitle }: Pick<Passage, 'ch' | 'chTitle'>) => {
    const named = book.titles.flatMap((t, i) => (t === chTitle ? [i] : []))
    return named.length ? named : ch < book.titles.length ? [ch] : []
  }

  /** The chapter a place is in now */
  const home = (p: Pick<Passage, 'ch' | 'chTitle'>): number =>
    homes(p).sort((a, b) => Math.abs(a - p.ch) - Math.abs(b - p.ch))[0] ?? Math.max(0, book.titles.length - 1)

  /** Where the passage is now, or null when its words are gone */
  function find(p: Passage): { ch: number; s: number; e: number } | null {
    const words = lettersOf(p.text)
    if (!words.all) return { ch: home(p), s: p.s, e: p.e ?? p.s }
    const before = lettersOf(p.near?.[0] ?? '').all
    const after = lettersOf(p.near?.[1] ?? '').all
    const known = before.length + after.length

    /** The best of some matches: most like it, then nearest to where it was */
    let best: { ch: number; from: number; to: number; rank: number[] } | null = null
    const offer = (ch: number, from: number, to: number, ...like: number[]) => {
      const rank = [...like, -Math.abs(ch - p.ch), -Math.abs(chapter(ch).at[from] - p.s)]
      const first = best ? rank.findIndex((x, i) => x !== best!.rank[i]) : 0
      if (!best || (first >= 0 && rank[first] > best.rank[first])) best = { ch, from, to, rank }
    }

    /** Its very words */
    const exact = (ch: number, atHome: boolean) => {
      const { all, at, raw } = chapter(ch)
      for (const i of places(all, words.all)) {
        const to = i + words.all.length
        const like = shared(all.slice(Math.max(0, i - before.length), i), before, true) + shared(all.slice(to, to + after.length), after, false)
        // one short word is in many places: the letters around must say that it is this one
        if (words.all.length < LONG && (known ? like < Math.min(6, known) : !atHome)) continue
        const whole = !isLetter(raw[at[i] - 1]) && !isLetter(raw[at[to - 1] + 1])
        // with nothing kept around it: where it was, else as words of their own
        offer(ch, i, to, like, known ? 0 : ch === p.ch && inPlace(raw, p.s, at[i]) ? 2 : whole ? 1 : 0)
      }
    }

    /** Its words with a correction in them: found by its ends and by what is around it */
    const corrected = (ch: number) => {
      const { all, at, raw } = chapter(ch)
      const starts = new Set<number>()
      const ends = new Set<number>()
      for (const i of places(all, before.slice(-ANCHOR))) starts.add(i + Math.min(ANCHOR, before.length))
      for (const i of places(all, after.slice(0, ANCHOR))) ends.add(i)
      if (words.all.length >= ANCHOR) {
        for (const i of places(all, words.all.slice(0, ANCHOR))) starts.add(i)
        for (const i of places(all, words.all.slice(-ANCHOR))) ends.add(i + ANCHOR)
      }
      if (words.all.length >= LONG + ANCHOR) {
        // the correction is in its first or last words: from the next ones, to the edge of a word
        for (let i of places(all, words.all.slice(ANCHOR, 2 * ANCHOR))) {
          for (i = Math.max(0, i - ANCHOR); i > 0 && isLetter(raw[at[i] - 1]); ) i--
          starts.add(i)
        }
        for (let i of places(all, words.all.slice(-2 * ANCHOR, -ANCHOR))) {
          for (i = Math.min(all.length, i + 2 * ANCHOR); i < all.length && isLetter(raw[at[i - 1] + 1]); ) i++
          ends.add(i)
        }
      }
      const room = ANCHOR + words.all.length * 0.3
      for (const from of starts)
        for (const to of ends) {
          if (to <= from || Math.abs(to - from - words.all.length) > room) continue
          const like = alike(words.all, all.slice(from, to))
          if (like >= 0.6) offer(ch, from, to, like)
        }
    }

    const near = homes(p)
    const others = book.titles.map((_, i) => i).filter((i) => !near.includes(i))
    for (const ch of near) exact(ch, true)
    if (!best) for (const ch of near) corrected(ch)
    if (!best) for (const ch of others) exact(ch, false)
    if (!best && words.all.length >= LONG) for (const ch of others) corrected(ch)
    if (!best) return null

    const { ch, from, to } = best as { ch: number; from: number; to: number }
    const { raw, at } = chapter(ch)
    let [s, e] = [at[from], at[to - 1] + 1]
    // the same letters where it was: it stays as the reader selected it
    if (ch === p.ch && inPlace(raw, p.s, s) && (p.e === undefined || inPlace(raw, e, p.e))) return { ch, s: p.s, e: p.e ?? e }
    // with the signs on its last letter, and the punctuation that was selected with it
    while (/\p{M}/u.test(raw[e] ?? '')) e++
    for (const c of p.text.slice(words.at[words.at.length - 1] + 1)) if (raw[e] === c) e++
    for (const c of p.text.slice(0, words.at[0]).split('').reverse()) if (raw[s - 1] === c) s--
    return { ch, s, e }
  }

  return { find, home, title: (ch: number) => book.titles[ch], around: (ch: number, s: number, e: number) => around(chapter(ch).raw, s, e) }
}

export type Finder = ReturnType<typeof finder>

/** A highlight where its words are now; the same object when nothing changed */
export function followHighlight<H extends Passage & { e: number }>(h: H, book: Finder): H {
  const found = book.find(h)
  const next = found
    ? { ...h, ...found, near: book.around(found.ch, found.s, found.e), chTitle: book.title(found.ch) }
    : // its chapter may be gone too: it keeps the name it had
      { ...h, ch: book.home(h), e: h.s }
  return JSON.stringify(next) === JSON.stringify({ ...h, near: h.near }) ? h : next
}

/** A page (a bookmark, or the place reached), by its first words. When they are gone it keeps its letters' count */
export function followPage<P extends { ch: number; chTitle: string; off: number }>(p: P, firstWords: string, book: Finder): P {
  // the first page is the first page, whatever its words
  const found = p.off > p.chTitle.length ? book.find({ ch: p.ch, chTitle: p.chTitle, s: p.off, text: firstWords }) : null
  const ch = found?.ch ?? book.home(p)
  const off = found && (ch !== p.ch || found.s !== p.off) ? found.s : p.off
  const chTitle = book.title(ch) ?? p.chTitle
  return ch === p.ch && off === p.off && chTitle === p.chTitle ? p : { ...p, ch, off, chTitle }
}
