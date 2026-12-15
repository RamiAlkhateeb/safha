// The book's page count: "صفحة ٣٧ من ٢١٢" across all chapters. Pages exist only for the screen and settings in use,
// so every chapter is laid out off screen (Paginator.count), a few at a time while the browser is idle, and counted
// again whenever the layout changes (a new size or setting). The open chapter is taken from the engine itself, so the
// book's page moves in step with the chapter's.
import type { Paginator } from './engine'

/** Counting runs in slices this long (ms), then lets the page breathe */
const SLICE = 25

const idle = () =>
  new Promise<void>((resolve) => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => resolve(), { timeout: 300 })
    else setTimeout(resolve, 16)
  })

export class BookPages {
  /** Pages of each chapter, for the layout in `counted`; null while counting */
  private counts: number[] | null = null
  private counted = ''
  private run = 0
  private readonly engine: Paginator
  private readonly html: (ch: number) => string
  private readonly chapters: number
  private readonly onCounted: () => void

  constructor(engine: Paginator, html: (ch: number) => string, chapters: number, onCounted: () => void) {
    this.engine = engine
    this.html = html
    this.chapters = chapters
    this.onCounted = onCounted
  }

  /** Call after every layout or page turn: counts again only when the page breaks may have moved */
  update() {
    const geometry = this.engine.geometry
    if (geometry === this.counted) return
    this.counted = geometry
    this.counts = null
    const run = ++this.run
    if (geometry === 'scroll') return
    void (async () => {
      const counts: number[] = []
      let since = -Infinity
      for (let ch = 0; ch < this.chapters; ch++) {
        if (performance.now() - since > SLICE) {
          await idle()
          since = performance.now()
        }
        if (run !== this.run) return
        const pages = await this.engine.count(this.html(ch))
        if (run !== this.run) return
        counts.push(pages)
      }
      this.counts = counts
      this.onCounted()
    })()
  }

  /** The page on screen and the pages in the book, with the open chapter as the engine has it; null while counting */
  at(ch: number): { page: number; pages: number } | null {
    const counts = this.counts
    if (!counts || this.engine.geometry !== this.counted) return null
    const before = counts.slice(0, ch).reduce((a, b) => a + b, 0)
    const after = counts.slice(ch + 1).reduce((a, b) => a + b, 0)
    return { page: before + this.engine.page + 1, pages: before + this.engine.pages + after }
  }

  /** Stops a count under way (the reader closes) */
  stop() {
    this.run++
  }
}
