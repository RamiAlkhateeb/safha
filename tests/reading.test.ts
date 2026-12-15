import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, bookProgress, isFinished, minutesLeft, minutesLeftInBook, paperFor, parseSettings } from '../src/domain/reading'

const chapters = [{ words: 100 }, { words: 300 }, { words: 600 }]

describe('reading rules', () => {
  it('weighs progress by words', () => {
    expect(bookProgress(chapters, 0, 0)).toBe(0)
    expect(bookProgress(chapters, 1, 0.5)).toBeCloseTo(0.25)
    expect(bookProgress(chapters, 2, 1)).toBe(1)
    expect(bookProgress([], 0, 0.5)).toBe(0)
  })

  it('calls a book finished only at its end, not on its last page', () => {
    expect(isFinished(bookProgress(chapters, 2, 1))).toBe(true)
    expect(isFinished(bookProgress(chapters, 2, 0.99))).toBe(false)
  })

  it('estimates time left at the reading pace of the script', () => {
    expect(minutesLeft(1800, 0.5, 'rtl')).toBe(5)
    expect(minutesLeft(2300, 0, 'ltr')).toBe(10)
    expect(minutesLeftInBook(chapters, 1, 0.5, 'rtl')).toBeCloseTo((150 + 600) / 180)
  })

  it('repairs saved settings it does not understand', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings({ size: 99, face: 1, paper: 'pink', mode: 'scroll', justify: false })).toEqual({
      ...DEFAULT_SETTINGS,
      face: 1,
      mode: 'scroll',
      justify: false,
    })
  })

  it('follows the phone until a paper is chosen', () => {
    expect(paperFor(DEFAULT_SETTINGS, false)).toBe('white')
    expect(paperFor(DEFAULT_SETTINGS, true)).toBe('black')
    expect(paperFor({ ...DEFAULT_SETTINGS, paper: 'ivory' }, true)).toBe('ivory')
  })
})
