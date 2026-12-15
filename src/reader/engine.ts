// The page engine. A chapter is laid out in CSS columns exactly one screen wide (two on a wide screen, a spread), and a
// page turn slides the column strip sideways. Places are character offsets into the chapter's text, never page
// numbers: a new text size changes every page number, but the offset of the first letter on the page survives it.
// Highlights are stored the same way and painted back as <mark>s after every render.
import type { Dir, LayoutMode } from '../domain/types'

export interface LayoutOptions {
  mode: LayoutMode
  /** Side margin of the page, also the gap between columns on a phone */
  margin: number
  /** A character offset to keep on screen */
  keep?: number
  /** Open on the last page (going back from the next chapter) */
  end?: boolean
}

export class Paginator {
  page = 0
  pages = 1
  /** Character offset of the first letter on screen */
  off = 0
  /** Columns per screen: 1 on a phone, 2 on a wide screen */
  n = 1
  private colW = 0
  private gap = 0
  private step = 0
  private mode: LayoutMode = 'pages'
  readonly stage: HTMLElement
  readonly flow: HTMLElement
  private readonly dir: Dir
  private readonly onChange: () => void

  constructor(stage: HTMLElement, flow: HTMLElement, dir: Dir, onChange: () => void) {
    this.stage = stage
    this.flow = flow
    this.dir = dir
    this.onChange = onChange
  }

  setContent(html: string) {
    this.flow.innerHTML = html
  }

  layout({ mode, margin, keep, end }: LayoutOptions) {
    const target = keep ?? this.off
    this.mode = mode
    const { stage, flow } = this
    stage.scrollLeft = 0
    if (mode === 'scroll') {
      flow.style.cssText = ''
      this.pages = 1
      this.page = 0
      stage.scrollTop = 0
      const rect = target > 0 ? this.rectAt(target) : null
      if (rect) stage.scrollTop = rect.top - stage.getBoundingClientRect().top - 8
      else if (end) stage.scrollTop = stage.scrollHeight
      this.off = this.firstVisibleOffset()
      this.onChange()
      return
    }
    stage.scrollTop = 0
    const W = stage.clientWidth
    const H = stage.clientHeight
    this.n = W >= 760 && W > H * 1.15 ? 2 : 1
    this.gap = this.n === 2 ? 72 : margin * 2
    this.colW = (W - (this.n - 1) * this.gap) / this.n
    this.step = W + this.gap
    Object.assign(flow.style, { width: `${W}px`, height: `${H}px`, columnCount: String(this.n), columnGap: `${this.gap}px` })
    flow.style.setProperty('--page-h', `${H}px`)
    const marker = document.createElement('span')
    marker.textContent = '\u200b'
    flow.appendChild(marker)
    this.pages = Math.max(1, Math.ceil((this.colOf(marker.getBoundingClientRect()) + 1) / this.n))
    marker.remove()
    const page = end ? this.pages - 1 : target > 0 ? this.pageOfOffset(target) : 0
    this.go(page, false)
  }

  go(page: number, animate = true) {
    if (this.mode === 'scroll') return
    this.page = Math.max(0, Math.min(page, this.pages - 1))
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.flow.classList.toggle('anim', animate && !reduce)
    this.flow.style.transform = `translateX(${this.translateFor(this.page)}px)`
    this.off = this.firstOffsetWhere((r) => this.pageOfRect(r) >= this.page)
    this.onChange()
  }

  /** Moves one page; returns 'next' or 'prev' when the chapter has no page that way */
  turn(d: 1 | -1): 'next' | 'prev' | null {
    if (this.mode === 'scroll') {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
      this.stage.scrollBy({ top: d * this.stage.clientHeight * 0.9, behavior: reduce ? 'auto' : 'smooth' })
      return null
    }
    if (this.page + d >= this.pages) return 'next'
    if (this.page + d < 0) return 'prev'
    this.go(this.page + d)
    return null
  }

  /** Follows a finger during a swipe */
  drag(dx: number) {
    this.flow.classList.remove('anim')
    this.flow.style.transform = `translateX(${this.translateFor(this.page) + dx}px)`
  }

  /** In scroll mode: call after the stage scrolls */
  scrolled() {
    if (this.mode !== 'scroll') return
    this.off = this.firstVisibleOffset()
    this.onChange()
  }

  /** How far through the chapter the screen is, 0..1 */
  fraction(): number {
    if (this.mode === 'scroll') {
      const max = this.stage.scrollHeight - this.stage.clientHeight
      return max > 0 ? Math.min(1, this.stage.scrollTop / max) : 1
    }
    return this.pages > 1 ? this.page / (this.pages - 1) : 1
  }

  /** Is this offset on the screen now? (bookmarks) */
  isOnScreen(off: number): boolean {
    if (this.mode === 'scroll') {
      const r = this.rectAt(off)
      const s = this.stage.getBoundingClientRect()
      return !!r && r.top >= s.top - 2 && r.top < s.bottom
    }
    return this.pageOfOffset(off) === this.page
  }

  // ---- text offsets ----

  /** The text node and the position in it for a chapter offset */
  textPoint(off: number): { node: Text; o: number } | null {
    const w = document.createTreeWalker(this.flow, NodeFilter.SHOW_TEXT)
    let acc = 0
    let last: Text | null = null
    for (let n = w.nextNode() as Text | null; n; n = w.nextNode() as Text | null) {
      if (acc + n.data.length > off) return { node: n, o: off - acc }
      acc += n.data.length
      last = n
    }
    return last ? { node: last, o: Math.max(0, last.data.length - 1) } : null
  }

  offsetOf(node: Node, o: number): number {
    const r = document.createRange()
    r.setStart(this.flow, 0)
    r.setEnd(node, o)
    return r.toString().length
  }

  /** The text from an offset, skipping the chapter heading (for snippets) */
  textFrom(off: number, length: number): string {
    const head = this.flow.querySelector('.chap')?.textContent?.length ?? 0
    const from = Math.max(off, head)
    return (this.flow.textContent ?? '').slice(from, from + length)
  }

  /** The current selection inside the page, as offsets */
  selection(): { s: number; e: number; text: string } | null {
    const sel = getSelection()
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null
    const r = sel.getRangeAt(0)
    if (!this.flow.contains(r.commonAncestorContainer)) return null
    const s = this.offsetOf(r.startContainer, r.startOffset)
    const e = this.offsetOf(r.endContainer, r.endOffset)
    const text = r.toString().replace(/\s+/g, ' ').trim()
    return e > s && text ? { s, e, text } : null
  }

  /** Wraps the text between two offsets in <mark>s (one per text node it crosses) */
  mark(s: number, e: number, className: string, id: string) {
    const w = document.createTreeWalker(this.flow, NodeFilter.SHOW_TEXT)
    const parts: [Text, number, number][] = []
    let acc = 0
    for (let n = w.nextNode() as Text | null; n && acc < e; n = w.nextNode() as Text | null) {
      const len = n.data.length
      if (acc + len > s) parts.push([n, Math.max(0, s - acc), Math.min(len, e - acc)])
      acc += len
    }
    for (const [node, a, b] of parts) {
      if (!node.data.slice(a, b).trim()) continue
      const r = document.createRange()
      r.setStart(node, a)
      r.setEnd(node, b)
      const m = document.createElement('mark')
      m.className = className
      m.dataset.h = id
      r.surroundContents(m)
    }
  }

  // ---- geometry ----

  private translateFor(page: number) {
    return page * this.step * (this.dir === 'rtl' ? 1 : -1)
  }

  /** Column index of a rectangle, counted from the start edge (the right in Arabic) */
  private colOf(rect: DOMRect): number {
    const f = this.flow.getBoundingClientRect()
    const dx = this.dir === 'rtl' ? f.right - rect.right : rect.left - f.left
    return Math.max(0, Math.floor((dx + 2) / (this.colW + this.gap)))
  }

  private pageOfRect = (rect: DOMRect) => Math.floor(this.colOf(rect) / this.n)

  private rectAt(off: number): DOMRect | null {
    const t = this.textPoint(off)
    if (!t) return null
    const r = document.createRange()
    r.setStart(t.node, t.o)
    r.setEnd(t.node, Math.min(t.o + 1, t.node.data.length))
    return r.getClientRects()[0] ?? r.getBoundingClientRect()
  }

  pageOfOffset(off: number): number {
    const rect = this.rectAt(off)
    return rect ? this.pageOfRect(rect) : 0
  }

  private firstVisibleOffset() {
    const top = this.stage.getBoundingClientRect().top + 4
    return this.firstOffsetWhere((r) => r.bottom > top)
  }

  /**
   * The first character whose box passes the test. The test must flip once in reading order (false … false, true …
   * true), so a binary search finds the character inside the first text node that reaches it.
   */
  private firstOffsetWhere(test: (r: DOMRect) => boolean): number {
    const w = document.createTreeWalker(this.flow, NodeFilter.SHOW_TEXT)
    const r = document.createRange()
    let acc = 0
    for (let n = w.nextNode() as Text | null; n; n = w.nextNode() as Text | null) {
      const len = n.data.length
      r.selectNodeContents(n)
      const rects = r.getClientRects()
      const last = rects[rects.length - 1]
      if (last && last.width + last.height > 0 && test(last)) {
        let lo = 0
        let hi = len - 1
        while (lo < hi) {
          const mid = (lo + hi) >> 1
          r.setStart(n, mid)
          r.setEnd(n, mid + 1)
          const q = r.getClientRects()[0]
          if (q && test(q)) hi = mid
          else lo = mid + 1
        }
        return acc + lo
      }
      acc += len
    }
    return acc
  }
}
