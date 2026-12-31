// Rules of the PDF reader: which pages are on screen, how large, and where the reader is. A PDF keeps its own pages, so
// a place in one is its page (Position.ch, from 0) with an offset of 0. Pure: no DOM, no PDF library.

/** A line of a PDF's own contents list */
export interface PdfEntry {
  title: string
  /** From 0 */
  page: number
  /** 0 for a chapter, 1 for a part of it, … */
  level: number
}

export interface Size {
  w: number
  h: number
}

/** The pages shown with this one: two side by side as in an open book, where the first page (the cover) is alone */
export function spreadOf(page: number, pages: number, two: boolean): number[] {
  if (!two || page === 0) return [page]
  const first = page % 2 ? page : page - 1
  return first + 1 < pages ? [first, first + 1] : [first]
}

export const ZOOM_MAX = 5
export const clampZoom = (z: number): number => (z < 1.05 ? 1 : Math.min(ZOOM_MAX, z))

/** The size on screen of pages side by side: at zoom 1 the whole of them fits in the box */
export function fitPages(pages: readonly Size[], box: Size, zoom: number): Size[] {
  const w = pages.reduce((a, p) => a + p.w, 0)
  const h = Math.max(...pages.map((p) => p.h))
  const scale = Math.min(box.w / w, box.h / h) * zoom
  return pages.map((p) => ({ w: Math.floor(p.w * scale), h: Math.floor(p.h * scale) }))
}

/** A phone gives a page's drawing only so much memory (iOS: 16.7 million dots): past this it is drawn less finely */
const DOTS_MAX = 12_000_000
/** How many dots wide to draw a page of this size, on a screen with `density` dots to a pixel */
export const dotsWide = ({ w, h }: Size, density: number): number => Math.max(1, Math.round(w * Math.min(density, Math.sqrt(DOTS_MAX / Math.max(1, w * h)))))

/** Progress with this as the last page on screen: 0 on the first page, 1 (finished) on the last */
export const pdfProgress = (last: number, pages: number): number => (pages > 1 ? Math.min(1, last / (pages - 1)) : 1)

/** The contents line this page is under */
export function entryAt(toc: readonly PdfEntry[], page: number): PdfEntry | undefined {
  let at: PdfEntry | undefined
  for (const e of toc) if (e.page <= page && (!at || e.page >= at.page)) at = e
  return at
}

/** A page number as typed, in either kind of digits; null when the book has no such page. From 0 */
export function typedPage(text: string, pages: number): number | null {
  const latin = text.trim().replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  const n = /^\d+$/.test(latin) ? Number(latin) : 0
  return n >= 1 && n <= pages ? n - 1 : null
}

/** A title in the file worth showing: many hold the name of the program or file they were made from */
export function goodTitle(title: string): boolean {
  const t = title.trim()
  return t.length > 1 && !/^(untitled|unknown|بلا عنوان|document\d*|microsoft (word|powerpoint)\b.*|about:blank|.*\.(docx?|pptx?|indd|qxd|html?|pdf|tex|dvi))$/i.test(t) && !/\uFFFD|^https?:/i.test(t)
}
