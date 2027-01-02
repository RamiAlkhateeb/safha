// Generated covers: a cloth colour and lettering colour, the same for a title every time.
import type { BookMeta, Dir } from './types'

/** The address of a book's cover picture: a free book's is a file in public/, an added book's is in the book itself */
export const coverUrl = ({ cover, source }: BookMeta) => (cover && source === 'seed' ? import.meta.env.BASE_URL + cover : cover)

export const CLOTH: readonly [string, string][] = [
  ['#1f4a5c', '#f4ead9'],
  ['#1f4e45', '#f1e7cf'],
  ['#8c3b4a', '#fbe9e4'],
  ['#3f3a52', '#ece4d3'],
  ['#5a4a1f', '#f5ecd2'],
  ['#24343c', '#e6ecea'],
  ['#7a1f1f', '#f8e6d6'],
  ['#5b2a4e', '#f3e3ea'],
]

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export const coverColors = (title: string): [string, string] => CLOTH[hash(title) % CLOTH.length]

/** The smallest title that can still be read on a small cover, in cqw */
const SMALLEST = 8

/**
 * Title size in cqw (a share of the cover's width), so the longest word fits on one line and the whole title above the
 * author. Arabic letters run narrower than Latin capitals and lower case, so Arabic titles can be set larger. A word too
 * long for that (a file name) is set at the smallest size and broken instead.
 */
export function coverTitleSize(title: string, dir: Dir): number {
  const longest = Math.max(1, ...title.split(/\s+/).map((w) => w.length))
  const n = title.length
  if (dir === 'rtl') return Math.max(SMALLEST, Math.min(n > 75 ? 9 : n > 40 ? 12 : n > 26 ? 14.5 : 17, 72 / (longest * 0.45)))
  return Math.max(SMALLEST, Math.min(n > 26 ? 10.5 : 13, 72 / (longest * 0.58)))
}
