// Generated covers: a cloth colour and lettering colour, the same for a title every time.
import type { Dir } from './types'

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

/**
 * Title size in cqw (a share of the cover's width), so the longest word fits on one line. Arabic letters run
 * narrower than Latin capitals and lower case, so Arabic titles can be set larger.
 */
export function coverTitleSize(title: string, dir: Dir): number {
  const longest = Math.max(1, ...title.split(/\s+/).map((w) => w.length))
  if (dir === 'rtl') return Math.min(17, 72 / (longest * 0.45))
  return Math.min(13, 72 / (longest * 0.58), title.length > 26 ? 10.5 : 13)
}
