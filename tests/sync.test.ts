import { describe, expect, it } from 'vitest'
import { authError, deleteConfirmed, isEmail, passwordOk } from '../src/domain/auth'
import { isAdded, mergeItems, mergePositions, mergeReading, same } from '../src/domain/sync'
import type { Position } from '../src/domain/types'

const at = (off: number, time: number, ch = 0): Position => ({ ch, off, at: time, pct: 0, chTitle: '', left: 0, snip: '' })

describe('this device and the account become one', () => {
  it('compares content, not the order of keys', () => {
    expect(same({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 })).toBe(true)
    expect(same({ a: 1 }, { a: 1, b: undefined })).toBe(true)
    expect(same({ a: [1, 2] }, { a: [2, 1] })).toBe(false)
    expect(same({}, [])).toBe(false)
  })

  it('keeps what each side added, and follows what each side deleted', () => {
    const base = { a: 1, b: 1, c: 1 }
    expect(mergeItems(base, { a: 1, c: 1, mine: 1 }, { a: 1, b: 1, theirs: 1 })).toEqual({ a: 1, mine: 1, theirs: 1 })
  })

  it('a change wins over a copy left as it was, and over a deletion', () => {
    expect(mergeItems({ a: 1, b: 1, c: 1 }, { a: 2, b: 1, c: 2 }, { a: 1, b: 3 })).toEqual({ a: 2, b: 3, c: 2 })
  })

  it('at a first sign-in nothing is lost', () => {
    expect(mergeItems({}, { a: 1 }, { b: 2 })).toEqual({ a: 1, b: 2 })
  })

  it('takes the later place, but opening a book is not reading it', () => {
    expect(mergePositions({ x: at(0, 1) }, { x: at(50, 5) }, { x: at(90, 9) }).x.off).toBe(90)
    expect(mergePositions({ x: at(0, 1) }, { x: at(0, 99) }, { x: at(90, 9) }).x.off).toBe(90)
    expect(mergePositions({}, { x: at(50, 9) }, { x: at(90, 5) }).x.off).toBe(50)
  })

  it('adds up time read on two devices, once', () => {
    const day = (sec: number, goal = 10) => ({ goal, days: { '2026-01-01': { sec, goal } } })
    const merged = mergeReading(day(100), day(160), day(130))
    expect(merged.days['2026-01-01'].sec).toBe(190)
    // merged again with nothing new, it stays
    expect(mergeReading(merged, merged, merged)).toEqual(merged)
    expect(mergeReading(day(100), day(100, 20), day(100)).goal).toBe(20)
    expect(mergeReading(undefined, day(60), { goal: 0, days: {} })).toEqual(day(60))
  })

  it('tells added books from those of the app', () => {
    expect(isAdded(`u${Date.now().toString(36)}ab12`)).toBe(true)
    for (const id of ['investing', 'kalila', 'muqaddima', 'muallaqat', 'mutanabbi', 'shawqi']) expect(isAdded(id)).toBe(false)
  })
})

describe('account rules', () => {
  it('asks for 8 characters with a letter and a number', () => {
    expect(['abcdefg1', 'كلمةسرية7'].every(passwordOk)).toBe(true)
    expect(['abc1', 'abcdefgh', '12345678'].some(passwordOk)).toBe(false)
    expect(isEmail(' a@b.co ')).toBe(true)
    expect(isEmail('a@b')).toBe(false)
    expect(deleteConfirmed(' حذف ')).toBe(true)
    expect(deleteConfirmed('')).toBe(false)
  })
  it('names what went wrong', () => {
    expect(authError({ code: 'invalid_credentials' })).toBe('invalid')
    expect(authError({ code: 'over_email_send_rate_limit' })).toBe('rate')
    expect(authError(new TypeError('Failed to fetch'))).toBe('network')
    expect(authError(null)).toBe('unknown')
  })
})
