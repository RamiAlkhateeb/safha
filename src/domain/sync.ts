// How what is on this device and what is in the account become one. Each is compared with the copy they last had in
// common (`base`): what only one side changed is taken from it, so a highlight deleted on one device is deleted on the
// other, and one made there is added. Pure: src/state/sync.ts reads and writes.
import type { ReadingLog } from './goal'
import type { Position } from './types'

/** Things by id. The account keeps every kind this way */
export type Items<T = unknown> = Record<string, T>

/** The same content, whatever the order of its keys (the database keeps its own order) */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
  const [x, y] = [a as Items, b as Items]
  const keys = new Set([...Object.keys(x), ...Object.keys(y)])
  for (const k of keys) if (!same(x[k], y[k])) return false
  return true
}

/** `equal`: is it unchanged? `pick`: which to keep when both sides changed it */
export function mergeItems<T>(
  base: Items<T>,
  local: Items<T>,
  remote: Items<T>,
  equal: (a: T, b: T) => boolean = same,
  pick: (local: T, remote: T) => T = (l) => l,
): Items<T> {
  const out: Items<T> = {}
  for (const id of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const [b, l, r] = [base[id], local[id], remote[id]]
    if (l !== undefined && r !== undefined) out[id] = equal(l, r) || (b !== undefined && equal(l, b)) ? r : b !== undefined && equal(r, b) ? l : pick(l, r)
    // on one side only: the other deleted it, unless it is new or was changed here since
    else if (l !== undefined) {
      if (b === undefined || !equal(l, b)) out[id] = l
    } else if (r !== undefined && (b === undefined || !equal(r, b))) out[id] = r
  }
  return out
}

/** Where a highlight or bookmark is: the app moves it when the book is edited (places.ts), which is not the reader changing it */
const PLACE = ['ch', 'chTitle', 's', 'e', 'near', 'off']

/**
 * Highlights and bookmarks. What the reader did decides which is kept, so one deleted elsewhere does not come back as
 * the app moved it here. A move made here is then put on it: the text on this device is the one it fits
 */
export function mergeMarks<T extends object>(base: Items<T>, local: Items<T>, remote: Items<T>): Items<T> {
  const part = (x: T, place: boolean) => Object.fromEntries(Object.entries(x).filter(([k]) => PLACE.includes(k) === place))
  const out = mergeItems(base, local, remote, (a, b) => same(part(a, false), part(b, false)))
  for (const id of Object.keys(out)) {
    const mine = local[id] && part(local[id], true)
    if (mine && !(base[id] && same(mine, part(base[id], true)))) out[id] = { ...out[id], ...mine }
  }
  return out
}

/** A place counts as changed when the reader moved: only opening a book must not win over reading on elsewhere */
export const mergePositions = (base: Items<Position>, local: Items<Position>, remote: Items<Position>) =>
  mergeItems(base, local, remote, (a, b) => a.ch === b.ch && a.off === b.off, (l, r) => (r.at > l.at ? r : l))

/** Time read adds up: each side's minutes since the common copy count */
export function mergeReading(base: ReadingLog | undefined, local: ReadingLog, remote: ReadingLog): ReadingLog {
  const days: ReadingLog['days'] = {}
  for (const key of new Set([...Object.keys(local.days), ...Object.keys(remote.days)])) {
    const [b, l, r] = [base?.days[key], local.days[key], remote.days[key]]
    if (!l || !r) days[key] = l ?? r
    else days[key] = { sec: r.sec + Math.max(0, l.sec - (b?.sec ?? 0)), goal: b && b.goal !== l.goal ? l.goal : r.goal || l.goal }
  }
  return { goal: base && base.goal !== local.goal ? local.goal : base ? remote.goal : remote.goal || local.goal, days }
}

/**
 * A book the reader added, by its id (src/import/index.ts). It is only on this device, and so are the place and marks in
 * it: they are not sent to the account
 */
export const isAdded = (book: string): boolean => /^u[a-z\d]{10,}$/.test(book)
