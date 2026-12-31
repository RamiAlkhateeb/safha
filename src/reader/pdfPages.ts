// The drawn pages of an open PDF. A page already drawn at another size is shown stretched while it is drawn again; those
// near the page on screen are drawn ahead, and the others are let go, as each can take tens of megabytes.
import { drawPage, type PdfDoc } from '../import/pdf'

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
  private readonly doc: PdfDoc

  constructor(doc: PdfDoc) {
    this.doc = doc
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

  keep(indexes: readonly number[]) {
    for (const [index, page] of this.pages) {
      if (indexes.includes(index)) continue
      page.cancel()
      free(page.canvas)
      this.pages.delete(index)
    }
  }
}
