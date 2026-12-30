// The daily reading goal: minutes a day, and how many days in a row it was reached.
import { counted } from './format'

export interface ReadingDay {
  /** Seconds read that day */
  sec: number
  /** The goal in minutes that day, so a new goal does not undo the days before it; 0: none */
  goal: number
}

export interface ReadingLog {
  /** Minutes a day; 0: no goal */
  goal: number
  /** By local date, "2026-03-01" */
  days: Record<string, ReadingDay>
}

export const GOALS = [5, 10, 15, 20, 30, 45, 60] as const
export const NO_LOG: ReadingLog = { goal: 0, days: {} }

/** The reader's own date, not UTC: a day ends at their midnight */
export const dayKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The date `n` days before (at noon, which a change of clocks can't move to another day) */
export const daysBefore = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 12)

export const reached = (day?: ReadingDay): boolean => !!day && day.goal > 0 && day.sec >= day.goal * 60

export function addTime(log: ReadingLog, now: Date, sec: number): ReadingLog {
  const key = dayKey(now)
  return { ...log, days: { ...log.days, [key]: { sec: (log.days[key]?.sec ?? 0) + sec, goal: log.goal } } }
}

/** A new goal counts from today */
export function setGoal(log: ReadingLog, now: Date, goal: number): ReadingLog {
  const key = dayKey(now)
  const today = log.days[key]
  return { goal, days: today ? { ...log.days, [key]: { ...today, goal } } : log.days }
}

/** Days in a row up to today. Today not reached yet does not end it: there is still time */
export function streak(log: ReadingLog, now: Date): number {
  let n = 0
  for (let i = reached(log.days[dayKey(now)]) ? 0 : 1; reached(log.days[dayKey(daysBefore(now, i))]); i++) n++
  return n
}

export const streakDays = (n: number): string => counted(n, ['يوم واحد', 'يومان', 'أيام', 'يومًا'])

export function parseLog(raw: unknown): ReadingLog {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { goal?: unknown; days?: unknown }
  const amount = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)
  const days: Record<string, ReadingDay> = {}
  if (r.days && typeof r.days === 'object')
    for (const [key, d] of Object.entries(r.days as Record<string, Partial<ReadingDay> | null>))
      if (/^\d{4}-\d\d-\d\d$/.test(key) && d) days[key] = { sec: amount(d.sec), goal: amount(d.goal) }
  return { goal: amount(r.goal), days }
}
