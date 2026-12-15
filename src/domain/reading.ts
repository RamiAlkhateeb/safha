// Reading rules: progress, time left and the reader's settings. Pure: no DOM, no storage.
import type { Chapter, Dir, Paper, Settings } from './types'

/** Words a minute, a typical silent-reading pace; Arabic script reads a little slower */
export const WPM: Record<Dir, number> = { rtl: 180, ltr: 230 }

export const TEXT_SIZES = [16, 17, 18, 19, 20, 22, 24, 27, 30] as const
export const LINE_HEIGHTS = [1.6, 1.85, 2.1] as const
export const MARGINS = [14, 26, 44] as const

export interface Face {
  name: string
  family: string
}
/** Book faces. Each lists a Latin face too, for books in other languages and Latin words inside Arabic text */
export const FACES: readonly Face[] = [
  { name: 'نسخ', family: "'Noto Naskh Arabic', 'Literata', serif" },
  { name: 'أميري', family: "'Amiri', 'Literata', serif" },
  { name: 'حديث', family: "'IBM Plex Sans Arabic', system-ui, sans-serif" },
]

export const PAPERS: readonly { id: Paper; name: string }[] = [
  { id: 'white', name: 'أبيض' },
  { id: 'ivory', name: 'عاجي' },
  { id: 'grey', name: 'رمادي' },
  { id: 'black', name: 'أسود' },
]

export const DEFAULT_SETTINGS: Settings = { size: 3, face: 0, lh: 1, margin: 1, paper: null, justify: true, mode: 'pages' }

/** Keeps a saved settings object usable after the app changes: unknown or out-of-range values fall back to defaults */
export function parseSettings(raw: unknown): Settings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Settings, unknown>>
  const idx = (v: unknown, len: number, d: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < len ? (v as number) : d)
  return {
    size: idx(s.size, TEXT_SIZES.length, DEFAULT_SETTINGS.size),
    face: idx(s.face, FACES.length, DEFAULT_SETTINGS.face),
    lh: idx(s.lh, LINE_HEIGHTS.length, DEFAULT_SETTINGS.lh),
    margin: idx(s.margin, MARGINS.length, DEFAULT_SETTINGS.margin),
    paper: PAPERS.some((p) => p.id === s.paper) ? (s.paper as Paper) : null,
    justify: typeof s.justify === 'boolean' ? s.justify : DEFAULT_SETTINGS.justify,
    mode: s.mode === 'scroll' ? 'scroll' : 'pages',
  }
}

/** The paper to show: the reader's choice, else white by day and black at night */
export const paperFor = (settings: Settings, prefersDark: boolean): Paper => settings.paper ?? (prefersDark ? 'black' : 'white')

/** Whole-book progress from the chapter and how far into it the reader is (0..1), weighted by words */
export function bookProgress(chapters: readonly Pick<Chapter, 'words'>[], ch: number, frac: number): number {
  const total = chapters.reduce((a, c) => a + c.words, 0)
  if (!total) return 0
  let before = 0
  for (let i = 0; i < ch && i < chapters.length; i++) before += chapters[i].words
  const here = chapters[ch]?.words ?? 0
  return Math.min(1, (before + Math.min(1, Math.max(0, frac)) * here) / total)
}

/** The book was read to its end note, the screen after its last page: progress is exactly 1 only there */
export const isFinished = (pct: number): boolean => pct >= 1

export const minutesLeft = (words: number, frac: number, dir: Dir): number => (words * (1 - Math.min(1, Math.max(0, frac)))) / WPM[dir]

export function minutesLeftInBook(chapters: readonly Pick<Chapter, 'words'>[], ch: number, frac: number, dir: Dir): number {
  let rest = 0
  for (let i = ch + 1; i < chapters.length; i++) rest += chapters[i].words
  return minutesLeft(chapters[ch]?.words ?? 0, frac, dir) + rest / WPM[dir]
}
