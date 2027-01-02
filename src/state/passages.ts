// The pictures of highlights in added PDFs, for the library: drawn from the books themselves, one at a time, with one
// book open at once as some are large.
import type { Highlight } from '../domain/types'
import type { PdfDoc } from '../import/pdf'
import { getUpload } from './library'

export class Passages {
  private open: { book: string; doc: Promise<PdfDoc>; close: () => void } | null = null
  private last: Promise<unknown> = Promise.resolve()
  private closed = false

  readonly draw = (h: Highlight): Promise<HTMLCanvasElement> => {
    const next = this.last.then(() => this.drawNow(h))
    this.last = next.catch(() => {})
    return next
  }

  private async drawNow(h: Highlight) {
    const { drawPassage, openPdf } = await import('../import/pdf')
    if (this.open?.book !== h.book) {
      this.open?.close()
      this.open = null
      const file = this.closed ? undefined : (await getUpload(h.book))?.pdf
      if (!file || this.closed) throw new Error('not open')
      this.open = { book: h.book, ...openPdf(file) }
    }
    return drawPassage(await this.open.doc, h.ch, h.boxes!, window.devicePixelRatio || 1)
  }

  close() {
    this.closed = true
    this.open?.close()
    this.open = null
  }
}
