import { describe, expect, it } from 'vitest'
import { inBoxes, passageOf, pdfWords, wordAt, wordNear, wordsBetween, type PdfLetter } from '../src/domain/pdfWords'

const W = 400
const H = 600

/** Letters 5 wide at size 10, a space between words; drawn from the left, or for Arabic as it goes, from the right */
function line(text: string, x: number, y: number, { rtl = false, spaces = true, size = 10 } = {}): PdfLetter[] {
  const out: PdfLetter[] = []
  let at = x
  for (const t of text) {
    const [x0, x1] = rtl ? [at - size / 2, at] : [at, at + size / 2]
    if (t !== ' ' || spaces) out.push({ t, x0, x1, y, size, up: 0.8 * size, down: 0.3 * size })
    at = rtl ? x0 : x1
  }
  return out
}
const all = (letters: PdfLetter[], dir: 'rtl' | 'ltr' = 'rtl') => {
  const words = pdfWords(letters, W, H, dir)
  return { words, text: words.words.length ? wordsBetween(words, 0, words.words.length - 1).text : '' }
}

describe('the words on a page', () => {
  it('are put together from letters, whichever way the file draws them', () => {
    const drawn = line('قال الملك لبيدبا', 300, 100, { rtl: true })
    expect(all(drawn).text).toBe('قال الملك لبيدبا')
    expect(all([...drawn].reverse()).text).toBe('قال الملك لبيدبا')
  })

  it('are told apart by the gaps between them when the file has no spaces', () => {
    expect(all(line('On reading books', 50, 100, { spaces: false }), 'ltr').text).toBe('On reading books')
    // letters spread out evenly are still one word
    const wide = [...'READ'].map((t, i): PdfLetter => ({ t, x0: 50 + i * 9, x1: 55 + i * 9, y: 100, size: 10, up: 8, down: 3 }))
    expect(all(wide, 'ltr').text).toBe('READ')
  })

  it('are not split by a space drawn under their letters', () => {
    const drawn = line('البغضاء', 300, 100, { rtl: true })
    expect(all([...drawn, { ...drawn[3], t: ' ' }]).text).toBe('البغضاء')
  })

  it('are spelled with their own letters: shapes, letters drawn as one, and vowel signs', () => {
    const shapes: PdfLetter[] = [
      // ن ا ّ ب as they are drawn from the left: the sign is before its letter, and over the next one
      { t: 'ﻦ', x0: 80, x1: 88, y: 100, size: 10, up: 8, down: 3 },
      { t: 'ﺎ', x0: 88, x1: 91, y: 100, size: 10, up: 8, down: 3 },
      { t: 'ّ', x0: 88, x1: 90.5, y: 101, size: 10, up: 8, down: 3 },
      { t: 'ﺒ', x0: 91, x1: 94, y: 100, size: 10, up: 8, down: 3 },
      { t: 'لا', x0: 94, x1: 99, y: 100, size: 10, up: 8, down: 3 },
    ]
    expect(all(shapes).text).toBe('لابّان')
  })

  it('take the dots some fonts draw apart as part of their letters', () => {
    const drawn = line('كتاب', 300, 100, { rtl: true })
    const dots = (l: PdfLetter): PdfLetter => ({ ...l, t: '\0', x0: l.x0 + 1, x1: l.x0 + 1, y: 93 })
    const { words } = all([dots(drawn[1]), ...drawn, dots(drawn[3])]).words
    expect(words).toHaveLength(1)
    expect([words[0].x0, words[0].x1]).toEqual([280, 300])
  })

  it('keep numbers and English words in an Arabic line the right way round', () => {
    const drawn = [...line('طبع سنة', 300, 100, { rtl: true }), ...line('1984', 240, 100), ...line('في', 234, 100, { rtl: true }), ...line('New York', 180, 100)]
    expect(all(drawn).text).toBe('طبع سنة 1984 في New York')
  })

  it('follow columns down, not across, and a file that jumps about by height', () => {
    const column = (x: number, words: string[]) => words.flatMap((w, i) => line(w, x, 100 + i * 14, { rtl: true }))
    const right = column(350, ['ألف باء', 'تاء ثاء'])
    const left = column(150, ['جيم حاء', 'خاء دال'])
    expect(all([...right, ...left]).text).toBe('ألف باء تاء ثاء جيم حاء خاء دال')
    // even when they are close, and the first lines are at the same height
    const close = all([...column(350, ['ألف باء', 'تاء']), ...column(303, ['جيم حاء', 'خاء'])]).words
    expect(wordsBetween(close, 0, 2).text).toBe('ألف باء تاء')
    expect(wordsBetween(close, 0, 5).boxes).toHaveLength(4)
    const lines = ['واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية']
    const drawn = lines.map((w, i) => line(w, 300, 100 + i * 14, { rtl: true }))
    expect(all([7, 6, 5, 4, 3, 2, 1, 0].flatMap((i) => drawn[i])).text).toBe(lines.join(' '))
  })

  it('are read across a line spread to fill its width, though it is drawn from the left', () => {
    const drawn = [...line('إلى النهاية', 300, 100, { rtl: true }), ...line('البداية', 200, 100, { rtl: true })]
    expect(all([...drawn].reverse()).text).toBe('إلى النهاية البداية')
  })

  it('are none on a scanned page', () => {
    expect(all([]).words.words).toEqual([])
    expect(wordAt(all([]).words, 0.5, 0.5, 0.1)).toBe(-1)
  })
})

describe('selecting words', () => {
  const page = all([...line('قال الملك لبيدبا الفيلسوف', 300, 100, { rtl: true }), ...line('اضرب لي', 300, 114, { rtl: true }), ...line('مثلا', 300, 160, { rtl: true })]).words
  const said = (i: number) => page.words[i]?.t

  it('takes the word under the finger, or close by', () => {
    expect(said(wordAt(page, 290 / W, 98 / H, 0.03))).toBe('قال')
    expect(said(wordAt(page, 303 / W, 98 / H, 0.03))).toBe('قال')
    expect(wordAt(page, 50 / W, 400 / H, 0.03)).toBe(-1)
  })

  it('reaches the end of a short line, not the longer one above it', () => {
    expect(said(wordNear(page, 190 / W, 114 / H))).toBe('لي')
    expect(said(wordNear(page, 200 / W, 99 / H))).toBe('الفيلسوف')
    expect(said(wordNear(page, 290 / W, 500 / H))).toBe('مثلا')
    expect(said(wordNear(page, 200 / W, 500 / H))).toBe('مثلا')
  })

  it('gives a box to each line, the same from either end, and lines do not cover each other', () => {
    const one = wordsBetween(page, 1, 5)
    expect(one).toEqual(wordsBetween(page, 5, 1))
    expect([one.s, one.e, one.text]).toEqual([1, 6, 'الملك لبيدبا الفيلسوف اضرب لي'])
    expect(one.boxes).toHaveLength(2)
    const [[x, y, w, h], [, below]] = one.boxes
    expect([x * W, (x + w) * W]).toEqual([expect.closeTo(175, 0), expect.closeTo(280, 0)])
    expect(y + h).toBeLessThanOrEqual(below + 0.0002)
    expect(inBoxes(one.boxes, 200 / W, 98 / H)).toBe(true)
    expect(inBoxes(one.boxes, 290 / W, 98 / H)).toBe(false)
  })
})

describe('a highlight in a PDF', () => {
  it('is shown by its first lines, inside the page', () => {
    const boxes = Array.from({ length: 9 }, (_, i): [number, number, number, number] => [0.1, i * 0.05, 0.9, 0.04])
    const [x, y, w, h] = passageOf(boxes)
    expect([x, y]).toEqual([expect.closeTo(0.096), 0])
    expect(x + w).toBeLessThanOrEqual(1)
    expect(y + h).toBeCloseTo(0.196)
  })

  it('says nothing when the file names its letters wrong', () => {
    expect(all(line('ÇáÓáÇã Úáíßã', 50, 100)).text).toBe('')
    expect(all([...line('الكتاب', 300, 100, { rtl: true }), ...line('\0', 200, 100)]).text).toBe('')
    expect(all(line('Une âme déjà réveillée', 50, 100), 'ltr').text).toBe('Une âme déjà réveillée')
    // a bullet of the font's own is no reason to doubt the other lines
    const { words } = all([...line('\uf0b7 أولا', 300, 100, { rtl: true }), ...line('ثانيا', 300, 114, { rtl: true })])
    expect([wordsBetween(words, 0, 1).text, wordsBetween(words, 1, 2).text]).toEqual(['', 'أولا ثانيا'])
  })
})
