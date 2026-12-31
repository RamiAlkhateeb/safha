// A modal sheet: rises from the bottom on a phone, sits in the middle on a wide screen. Named, focused when it opens,
// closed by Escape, ✕ or a tap outside, and focus goes back to what opened it. Tab goes round inside
// it. Inside the reader it takes the paper's colours (CSS variables from .reader).
//
// A clear sheet leaves the page undimmed and stays at the bottom on every screen, so a change made in it can be seen
// on the page above. A sheet with more to show opens short; its head can be dragged up for the rest, down for less, then
// down again to close (the sheet's own button does the same without a drag).
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { Icon } from './Icon'

/** How far the head must be dragged to count */
const PULL = 40

/** What Tab reaches inside the sheet as it is now, in order */
const stops = (sheet: HTMLElement) =>
  [...sheet.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')].filter(
    (el) => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length > 0,
  )

export function Sheet({
  title,
  onClose,
  children,
  clear = false,
  more,
}: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  clear?: boolean
  more?: { shown: boolean; show: (shown: boolean) => void }
}) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const drag = useRef<{ y: number; dy: number; id: number } | null>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close.current()
      } else if (e.key === 'Tab' && ref.current) {
        // past the last stop comes the first, and before the first the last; in between the browser moves on its own
        const all = stops(ref.current)
        const at = document.activeElement
        const within = ref.current.contains(at)
        const next = e.shiftKey
          ? (!within || at === ref.current || at === all[0]) && all.at(-1)
          : (!within || at === all.at(-1)) && all[0]
        if (next) {
          e.preventDefault()
          next.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  // ---- dragging the head: the sheet follows the finger down, and only a little up ----
  const follow = (dy: number) => {
    const sheet = ref.current
    if (!sheet) return
    sheet.classList.toggle('dragging', dy !== 0)
    sheet.style.transform = dy ? `translateY(${dy > 0 ? dy : Math.max(dy / 4, -24)}px)` : ''
  }
  const onPointerDown = (e: PointerEvent) => {
    if (!more || (e.target as Element).closest('button')) return
    drag.current = { y: e.clientY, dy: 0, id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    d.dy = e.clientY - d.y
    follow(d.dy)
  }
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id || !more) return
    drag.current = null
    follow(0)
    if (Math.abs(d.dy) < 8) more.show(!more.shown)
    else if (d.dy < -PULL) more.show(true)
    else if (d.dy > PULL) {
      if (more.shown) more.show(false)
      else onClose()
    }
  }
  const onPointerCancel = () => {
    drag.current = null
    follow(0)
  }

  return (
    <div className={`scrim${clear ? ' clear' : ''}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet${more ? ' pull' : ''}`} role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabIndex={-1} ref={ref}>
        <div className="sheet-head" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}>
          <h2 id="sheet-title">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
