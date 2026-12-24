import { describe, expect, it } from 'vitest'
import { KEEP_DAYS, days, daysLeft } from '../src/domain/deleted'

const DAY = 24 * 60 * 60 * 1000

describe('deleted books', () => {
  it('are kept for 30 days', () => {
    const at = Date.UTC(2026, 0, 1)
    expect(daysLeft(at, at)).toBe(KEEP_DAYS)
    expect(daysLeft(at, at + 1000)).toBe(30)
    expect(daysLeft(at, at + DAY)).toBe(29)
    expect(daysLeft(at, at + 30 * DAY - 1000)).toBe(1)
    expect(daysLeft(at, at + 30 * DAY)).toBe(0)
    expect(daysLeft(at, at + 90 * DAY)).toBe(0)
  })

  it('never have more than 30 days left, whatever the clock says', () => {
    expect(daysLeft(5 * DAY, 0)).toBe(30)
  })

  it('say how many days in Arabic', () => {
    expect([1, 2, 3, 10, 11, 30].map(days)).toEqual(['يوم', 'يومين', '٣ أيام', '١٠ أيام', '١١ يومًا', '٣٠ يومًا'])
  })
})
