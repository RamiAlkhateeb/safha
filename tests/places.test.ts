import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { around, finder, followHighlight, followPage, isLost, type ChapterText } from '../src/domain/places'
import { mergeMarks } from '../src/domain/sync'

// the chapters of a free book, near enough to what the reader shows
const kalila: ChapterText[] = readFileSync('src/books/kalila.md', 'utf8')
  .replace(/\r/g, '')
  .split(/^## /m)
  .slice(1)
  .map((part) => ({ title: part.slice(0, part.indexOf('\n')), text: part.replace('\n', '') }))

const bookOf = (chapters: ChapterText[]) => finder({ titles: chapters.map((c) => c.title), text: (i) => chapters[i].text })
const mark = (chapters: ChapterText[], ch: number, words: string, nth = 0, near = true) => {
  let s = -1
  for (let n = 0; n <= nth; n++) s = chapters[ch].text.indexOf(words, s + 1)
  expect(s).toBeGreaterThanOrEqual(0)
  const e = s + words.length
  return { ch, chTitle: chapters[ch].title, s, e, text: words, near: near ? around(chapters[ch].text, s, e) : undefined }
}
const edit = (ch: number, fn: (text: string) => string, title?: string) =>
  kalila.map((c, i) => (i === ch ? { title: title ?? c.title, text: fn(title ? title + c.text.slice(c.title.length) : c.text) } : c))
const words = (chapters: ChapterText[], h: { ch: number; s: number; e: number }) => chapters[h.ch].text.slice(h.s, h.e)

describe('marks follow their words when a book is edited', () => {
  it('leaves everything as it is in a book that was not', () => {
    const book = bookOf(kalila)
    // pieces of every size, at every place: a few letters in the middle of a word too
    for (const [ch, { text, title }] of kalila.entries())
      for (let s = 0, n = 1; s < text.length; s += 37, n = (n % 90) + 7) {
        const e = Math.min(text.length, s + n)
        const h = { ch, chTitle: title, s, e, text: text.slice(s, e).replace(/\s+/g, ' ').trim(), near: around(text, s, e) }
        expect(followHighlight(h, book)).toBe(h)
        const old = { ...h, near: undefined }
        expect(followHighlight(old, book)).toMatchObject({ ch, s, e })
      }
  })

  it('moves with text put in or taken out before them, and tells the same word in two places apart', () => {
    const now = edit(0, (t) => t.replace('رجلٌ شيخ،', 'رجلٌ شيخ كبير، كثير المال والولد،'))
    for (const text of ['صاحب الدنيا يطلب', 'سريعٌ فناؤه', 'الأسد']) {
      const count = kalila[0].text.split(text).length - 1
      for (let nth = 0; nth < count; nth++) {
        const h = followHighlight(mark(kalila, 0, text, nth), bookOf(now))
        expect(h).toMatchObject({ s: mark(now, 0, text, nth).s, e: mark(now, 0, text, nth).e })
      }
    }
    // and back, when the edit is undone
    const h = mark(kalila, 0, 'سريعٌ فناؤه')
    expect(followHighlight(followHighlight(h, bookOf(now)), bookOf(kalila))).toEqual(h)
  })

  it('a highlight from before this was kept goes to the nearest place with its words', () => {
    const now = edit(0, (t) => t.replace('رجلٌ شيخ،', 'رجلٌ شيخ كبير،'))
    const h = followHighlight(mark(kalila, 0, 'صاحب الدنيا يطلب', 0, false), bookOf(now))
    expect(words(now, h)).toBe('صاحب الدنيا يطلب')
    expect(h.near).toEqual(around(now[0].text, h.s, h.e))
  })

  it('follows its chapter: another put first, a new title, a new order', () => {
    const h = mark(kalila, 0, 'صاحب الدنيا يطلب')
    const first = [{ title: 'تمهيد', text: 'تمهيدكلام في أول الكتاب، وفيه ذكر الأسد.' }, ...kalila]
    expect(followHighlight(h, bookOf(first))).toMatchObject({ ch: 1, s: h.s, chTitle: kalila[0].title })
    const renamed = edit(0, (t) => t, 'باب في الأسد')
    const moved = followHighlight(h, bookOf(renamed))
    expect(words(renamed, moved)).toBe(h.text)
    expect(moved.chTitle).toBe('باب في الأسد')
    expect(followHighlight(h, bookOf([...kalila].reverse())).ch).toBe(kalila.length - 1)
  })

  it('stays on its words when they are corrected, and keeps what the reader saved', () => {
    const h = mark(kalila, 0, 'صاحب الدنيا يطلب ثلاثة أمور')
    for (const [to, seen] of [
      ['صاحبُ الدُّنيا، يطلب ثلاثةَ أمور', 'صاحبُ الدُّنيا، يطلب ثلاثةَ أمور'],
      ['صاحب الدنيا يطلب ثلاثه امور', 'صاحب الدنيا يطلب ثلاثه امور'],
      ['صاحبة الدنيا تطلب ثلاثة أمور', 'صاحبة الدنيا تطلب ثلاثة أمور'],
    ]) {
      const now = edit(0, (t) => `${t.slice(0, 20)} زيادة ${t.slice(20).replace(h.text, to)}`)
      const moved = followHighlight(h, bookOf(now))
      expect(words(now, moved)).toBe(seen)
      expect(moved.text).toBe(h.text)
      expect(followHighlight(moved, bookOf(now))).toBe(moved)
    }
  })

  it('is on no other words when its own are gone, and comes back with them', () => {
    for (const text of ['صاحب الدنيا يطلب ثلاثة أمور', 'فناؤه']) {
      const h = mark(kalila, 0, text)
      const now = edit(0, (t) => t.slice(0, h.s - 60) + t.slice(h.e + 60))
      const lost = followHighlight(h, bookOf(now))
      expect(isLost(lost)).toBe(true)
      expect(lost.text).toBe(text)
      expect(followHighlight(lost, bookOf(now))).toBe(lost)
      expect(followHighlight(lost, bookOf(kalila))).toEqual(h)
    }
    // nor under the name of the chapter that took its chapter's place
    const h = mark(kalila, 0, 'صاحب الدنيا يطلب')
    expect(followHighlight(h, bookOf(kalila.slice(1)))).toMatchObject({ chTitle: kalila[0].title, e: h.s })
  })

  it('keeps the page a reader reached', () => {
    const text = kalila[1].text
    const off = text.indexOf(' ', 400) + 1
    const snip = text.slice(off).split(/\s+/).slice(0, 18).join(' ')
    const p = { ch: 1, chTitle: kalila[1].title, off }
    expect(followPage(p, snip, bookOf(kalila))).toBe(p)
    const now = [{ title: 'تمهيد', text: 'تمهيدكلام.' }, ...edit(1, (t) => t.replace(/^(.{60})/s, '$1 زيادة '))]
    expect(followPage(p, snip, bookOf(now))).toMatchObject({ ch: 2, off: off + 7, chTitle: p.chTitle })
    // the first page, and one whose words are gone, keep their count in the chapter
    expect(followPage({ ...p, off: 0 }, 'كلام', bookOf(now))).toMatchObject({ ch: 2, off: 0 })
    expect(followPage(p, 'كلام ليس في هذا الكتاب من أوله إلى آخره', bookOf(now))).toMatchObject({ ch: 2, off })
  })
})

describe('marks the app moved, in the account', () => {
  const h: { id: string; s: number; e: number; c: string; note?: string } = { id: 'a', s: 5, e: 9, c: 'y' }
  const moved = { ...h, s: 8, e: 12, near: ['x', 'y'] }

  it('one deleted elsewhere does not come back because it was moved here', () => {
    expect(mergeMarks({ a: h }, { a: moved }, {})).toEqual({})
    expect(mergeMarks({ a: h }, {}, { a: moved })).toEqual({})
    // but one the reader changed does
    expect(mergeMarks({ a: h }, { a: { ...h, c: 'g' } }, {})).toEqual({ a: { ...h, c: 'g' } })
  })

  it('a note written elsewhere and the new place here are both kept', () => {
    expect(mergeMarks({ a: h }, { a: moved }, { a: { ...h, note: 'ن' } })).toEqual({ a: { ...moved, note: 'ن' } })
    expect(mergeMarks({ a: h }, { a: h }, { a: moved })).toEqual({ a: moved })
    expect(mergeMarks({ a: h }, { a: moved }, { a: h })).toEqual({ a: moved })
  })
})
