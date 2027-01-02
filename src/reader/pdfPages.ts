// The drawn pages of an open PDF. A page already drawn at another size is shown stretched while it is drawn again; those
// near the page on screen are drawn ahead, and the others are let go, as each can take tens of megabytes. Also the words
// on them, for highlights.
import { pdfWords, type PdfWords } from '../domain/pdfWords'
import type { Dir } from '../domain/types'
import { drawPage, pageSize, readLetters, releasePage, type PdfDoc } from '../import/pdf'

interface Drawn {
  dots: number
  done: Promise<HTMLCanvasElement>
  cancel: () => void
  /** The last drawing that was finished, at whatever size */
  canvas?: HTMLCanvasElement
}

const free = (canvas?: HTMLCanvasElement) => {
  // Safari keeps a canvas's memory for a while after it is dropped, unless it is made empty
  if (canvas) canvas.width = canvas.height = 0
}

export class PdfPages {
  private readonly pages = new Map<number, Drawn>()
  private readonly said = new Map<number, { found: Promise<PdfWords>; words?: PdfWords }>()
  private readonly doc: PdfDoc
  private readonly dir: Dir

  /** `dir`: the book's, for a page that does not tell its own */
  constructor(doc: PdfDoc, dir: Dir) {
    this.doc = doc
    this.dir = dir
  }

  /** What there is of a page now */
  ready(index: number): HTMLCanvasElement | undefined {
    return this.pages.get(index)?.canvas
  }

  /** The page, `dots` wide. Fails when it can't be drawn, or when it is asked for at another size before it is done */
  draw(index: number, dots: number): Promise<HTMLCanvasElement> {
    const old = this.pages.get(index)
    if (old?.dots === dots) return old.done
    old?.cancel()
    const { done, cancel } = drawPage(this.doc, index, dots)
    const page: Drawn = { dots, cancel, canvas: old?.canvas, done }
    this.pages.set(index, page)
    page.done = done.then((canvas) => {
      if (this.pages.get(index) !== page) {
        free(canvas)
        throw new Error('cancelled')
      }
      page.canvas = canvas
      return canvas
    })
    // whoever asked hears of it; a page drawn ahead has no one
    page.done.catch(() => {})
    return page.done
  }

  /** The words on a page; none on a scanned one */
  words(index: number): Promise<PdfWords> {
    const known = this.said.get(index)
    if (known) return known.found
    const found = Promise.all([readLetters(this.doc, index), pageSize(this.doc, index)]).then(([letters, { w, h }]) => pdfWords(letters, w, h, this.dir))
    const page: { found: Promise<PdfWords>; words?: PdfWords } = { found }
    this.said.set(index, page)
    found.then(
      (words) => (page.words = words),
      // tried again when it is next asked for
      () => this.said.get(index) === page && this.said.delete(index),
    )
    return found
  }

  /** The words on a page, if they have been read */
  wordsNow(index: number): PdfWords | undefined {
    return this.said.get(index)?.words
  }

  keep(indexes: readonly number[]) {
    for (const index of this.said.keys()) if (!indexes.includes(index)) this.said.delete(index)
    for (const [index, page] of this.pages) {
      if (indexes.includes(index)) continue
      page.cancel()
      free(page.canvas)
      this.pages.delete(index)
      releasePage(this.doc, index)
    }
  }
}
