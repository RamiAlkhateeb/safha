import type { PdfEntry } from './pdf.ts'

// The app's data, in one place. Everything saved in the browser (localStorage, IndexedDB) has one of these shapes.

export type Dir = 'rtl' | 'ltr'

export interface Chapter {
  title: string
  /** Sanitised HTML (see src/import/sanitize.ts): never raw publisher markup */
  html: string
  words: number
}

/** The free first chapters of a book that is sold: what is free, what the full book adds, and where to buy it */
export interface Sample {
  /** What can be read here, e.g. "أول فصلين" */
  free: string
  /** The chapters only the full book has */
  rest: readonly string[]
  /** The address of its page in the shop */
  shop: string
}

/** What the library needs to show a book without opening it */
export interface BookMeta {
  id: string
  title: string
  author: string
  /** BCP 47 language of the text, e.g. "ar"; decides the reading direction */
  lang: string
  source: 'seed' | 'upload'
  /** Colours of a generated cloth cover: [cloth, lettering] */
  colors?: [string, string]
  /** A cover picture: a data: URL from an uploaded EPUB or a PDF's first page, or a free book's file in public/ */
  cover?: string | null
  /** One line under the title (seed books) */
  blurb?: string
  /** True for the seed books that hold selections only, until their full verified text is added */
  excerpt?: boolean
  /** Set on a book whose first chapters are free here and the rest is sold */
  sample?: Sample
  /** True for a free book that can also be downloaded: public/books/<id>.pdf */
  download?: boolean
  added?: number
  /** Set on a PDF, which keeps its own pages: how many there are */
  pages?: number
  /** When an added book was deleted; it can be put back for a while (deleted.ts), then it is erased */
  deleted?: number
}

export interface Book extends BookMeta {
  /** None in a PDF */
  chapters: Chapter[]
  /** A PDF's file, and its contents list */
  pdf?: ArrayBuffer
  toc?: PdfEntry[]
}

/** Where a reader stopped: saved as a character offset inside the chapter, so a new font size can't lose the place */
export interface Position {
  /** In a PDF, the page (from 0); `off` is then 0 */
  ch: number
  off: number
  /** Whole-book progress, 0..1 */
  pct: number
  chTitle: string
  /** Minutes left in the chapter at the reader's pace */
  left: number
  /** The first words of the page, shown on the library's "continue" card */
  snip: string
  at: number
}

export type HighlightColor = 'y' | 'g' | 'b' | 'p'

/** A place on a PDF's page: left, top, width and height, as fractions of the page's size */
export type PdfBox = [x: number, y: number, w: number, h: number]

export interface Highlight {
  id: string
  book: string
  ch: number
  chTitle: string
  /** Start and end as character offsets in the chapter's text */
  s: number
  e: number
  /** What it says; nothing in a PDF that does not name its letters right */
  text: string
  /** The letters before and after it, to find it again when the book is edited (places.ts) */
  near?: [string, string]
  /** In a PDF, where it is on the page `ch`, a box to each line; `s` and `e` then count the page's words */
  boxes?: PdfBox[]
  c: HighlightColor
  /** What the reader wrote about it */
  note?: string
  at: number
}

export interface Bookmark {
  id: string
  book: string
  ch: number
  chTitle: string
  off: number
  text: string
  at: number
}

export type Paper = 'white' | 'ivory' | 'grey' | 'black'
export type LayoutMode = 'pages' | 'scroll'

export interface Settings {
  /** Index into TEXT_SIZES */
  size: number
  /** Index into FACES */
  face: number
  /** Index into LINE_HEIGHTS */
  lh: number
  /** Index into MARGINS */
  margin: number
  /** null follows the phone: white by day, black at night */
  paper: Paper | null
  justify: boolean
  mode: LayoutMode
}
