// A highlight in a PDF, as a small picture of its place on the page: the words the file holds can be wrong, its page is
// not. Drawn once it comes near the screen.
import { useEffect, useRef, useState } from 'react'
import { num } from '../domain/format'
import { passageOf } from '../domain/pdfWords'
import type { Highlight } from '../domain/types'
import { PdfBoxes } from './PdfBoxes'

export type DrawPassage = (h: Highlight) => Promise<HTMLCanvasElement>

/** All inline, as it is also used inside buttons */
export function Passage({ h, draw }: { h: Highlight; draw: DrawPassage }) {
  const frame = useRef<HTMLSpanElement>(null)
  const holder = useRef<HTMLSpanElement>(null)
  const [state, setState] = useState<'waiting' | 'drawn' | 'failed'>('waiting')
  // a highlight's place never changes: a new colour or note is no reason to draw it again
  const mark = useRef(h)
  useEffect(() => {
    let alive = true
    const watch = new IntersectionObserver(
      (seen) => {
        if (!seen.some((s) => s.isIntersecting)) return
        watch.disconnect()
        draw(mark.current).then(
          (canvas) => {
            if (!alive) return
            canvas.style.inlineSize = `${canvas.width / (window.devicePixelRatio || 1)}px`
            holder.current?.replaceChildren(canvas)
            setState('drawn')
          },
          () => alive && setState('failed'),
        )
      },
      { rootMargin: '300px' },
    )
    watch.observe(frame.current!)
    return () => {
      alive = false
      watch.disconnect()
    }
  }, [draw])
  const boxes = h.boxes ?? []
  return (
    <span className={`passage ${state}`} ref={frame} role="img" aria-label={h.text || `موضع في صفحة ${num(h.ch + 1)}`}>
      <span ref={holder} />
      {state === 'drawn' && (
        <span className="pdf-marks" dir="ltr">
          <PdfBoxes boxes={boxes} className={h.c} within={passageOf(boxes)} />
        </span>
      )}
      {state === 'failed' && <span className="passage-failed">تعذّر عرض هذا الموضع.</span>}
    </span>
  )
}
