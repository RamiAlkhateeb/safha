import { describe, expect, it } from 'vitest'
import { clampZoom, dotsWide, entryAt, fitPages, goodTitle, pdfProgress, spreadOf, typedPage } from '../src/domain/pdf'

describe('the pages on screen', () => {
  it('is one page on a phone, and a cover then pairs on a wide screen', () => {
    expect(spreadOf(4, 10, false)).toEqual([4])
    expect(spreadOf(0, 10, true)).toEqual([0])
    expect(spreadOf(1, 10, true)).toEqual([1, 2])
    expect(spreadOf(2, 10, true)).toEqual([1, 2])
    expect(spreadOf(9, 10, true)).toEqual([9])
  })

  it('fits whole pages in the box, whichever way they are tight', () => {
    expect(fitPages([{ w: 100, h: 200 }], { w: 400, h: 400 }, 1)).toEqual([{ w: 200, h: 400 }])
    expect(fitPages([{ w: 100, h: 100 }, { w: 100, h: 50 }], { w: 100, h: 400 }, 2)).toEqual([{ w: 100, h: 100 }, { w: 100, h: 50 }])
  })

  it('never draws more dots than a phone can hold, and zoom has its limits', () => {
    expect(dotsWide({ w: 300, h: 400 }, 3)).toBe(900)
    const big = { w: 2000, h: 4000 }
    const wide = dotsWide(big, 3)
    expect(wide * wide * 2).toBeLessThan(12_100_000)
    expect([clampZoom(0.5), clampZoom(1.02), clampZoom(2), clampZoom(9)]).toEqual([1, 1, 2, 5])
  })
})

describe('the place in a PDF', () => {
  it('is finished on the last page only', () => {
    expect([pdfProgress(0, 5), pdfProgress(2, 5), pdfProgress(4, 5), pdfProgress(0, 1)]).toEqual([0, 0.5, 1, 1])
  })

  it('finds the contents line of a page, the deepest one that starts on it', () => {
    const toc = [
      { title: 'الأول', page: 1, level: 0 },
      { title: 'الثاني', page: 5, level: 0 },
      { title: 'جزء منه', page: 5, level: 1 },
    ]
    expect(entryAt(toc, 0)).toBeUndefined()
    expect(entryAt(toc, 4)?.title).toBe('الأول')
    expect(entryAt(toc, 9)?.title).toBe('جزء منه')
  })

  it('reads a typed page in either kind of digits', () => {
    expect([typedPage(' ١٢ ', 20), typedPage('12', 20), typedPage('۱۲', 20)]).toEqual([11, 11, 11])
    expect([typedPage('0', 20), typedPage('21', 20), typedPage('', 20), typedPage('1.5', 20), typedPage('ب', 20)]).toEqual([null, null, null, null, null])
  })
})

it('leaves out titles that only name a program or a file', () => {
  expect(['كليلة ودمنة', 'The Republic', 'Document Design'].every(goodTitle)).toBe(true)
  expect(['', 'untitled', 'Microsoft Word - كتاب.doc', 'final.docx', 'Document1', 'about:blank'].some(goodTitle)).toBe(false)
})
