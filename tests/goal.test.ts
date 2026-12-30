import { describe, expect, it } from 'vitest'
import { NO_LOG, addTime, dayKey, daysBefore, parseLog, reached, setGoal, streak, type ReadingLog } from '../src/domain/goal'

const now = new Date(2026, 2, 1, 22)
const log = (secs: (number | null)[], goal = 10): ReadingLog => ({
  goal,
  days: Object.fromEntries(secs.flatMap((sec, i) => (sec == null ? [] : [[dayKey(daysBefore(now, i)), { sec, goal }]]))),
})

describe('the reading goal', () => {
  it('adds time to the local day, late in the evening too', () => {
    const l = addTime(addTime({ ...NO_LOG, goal: 5 }, now, 200), now, 100)
    expect(l.days).toEqual({ '2026-03-01': { sec: 300, goal: 5 } })
    expect(reached(l.days['2026-03-01'])).toBe(true)
  })

  it('counts days in a row, across months, and today only once it is reached', () => {
    expect(streak(log([600, 600, 700, 10, 600]), now)).toBe(3)
    expect(streak(log([5, 600, 700]), now)).toBe(2)
    expect(streak(log([null, 600]), now)).toBe(1)
    expect(streak(log([600, null, 600]), now)).toBe(1)
    expect(streak(NO_LOG, now)).toBe(0)
  })

  it('a new goal counts from today and leaves the days before as they were', () => {
    const l = setGoal(log([600, 600, 600]), now, 60)
    expect(reached(l.days['2026-03-01'])).toBe(false)
    expect(streak(l, now)).toBe(2)
  })

  it('reads damaged storage as empty', () => {
    expect(parseLog(null)).toEqual(NO_LOG)
    expect(parseLog({ goal: 'x', days: { bad: { sec: 1 }, '2026-01-01': { sec: -4, goal: 5 }, '2026-01-02': null } })).toEqual({
      goal: 0,
      days: { '2026-01-01': { sec: 0, goal: 5 } },
    })
  })
})
