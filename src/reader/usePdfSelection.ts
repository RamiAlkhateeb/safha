// Selecting words on a PDF's page. The browser can't do it: a page is a picture, and in Arabic files its own layer of
// text takes the wrong words. A long press (or a drag with a mouse) takes a word and goes on to others as the finger
// moves; then a handle at each end can be dragged. Words are from PdfPages, places on the page are fractions of it.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { wordAt, wordNear, wordsBetween, type PdfWords } from '../domain/pdfWords'
import type { Dir, PdfBox } from '../domain/types'
import { toast } from '../state/toast'
import type { PdfPages } from './pdfPages'

/** How long a finger rests on a word to take it (ms) */
const HOLD = 450
/** How far a finger may shake while it does, and a mouse before it is dragging (px) */
const SHAKE = 10
const DRAG = 6
/** How far from a word still takes it, as a share of the page's width */
const REACH = 0.035

export interface PdfSelection {
  /** From 0 */
  page: number
  s: number
  e: number
  boxes: PdfBox[]
  text: string
  /** The way its first and last lines read: where the handles go */
  ends: [Dir, Dir]
}

interface Press {
  id: number
  x: number
  y: number
  touch: boolean
  timer?: ReturnType<typeof setTimeout>
  /** It is taking words, or about to */
  begun?: boolean
  page?: number
  words?: PdfWords
  /** What is added to the finger's place, when it holds a handle */
  dx: number
  dy: number
}

const sheetAt = (stage: HTMLElement | null, page: number) => stage?.querySelector<HTMLElement>(`[data-page="${page + 1}"]`)

const onSheet = (sheet: HTMLElement, x: number, y: number) => {
  const r = sheet.getBoundingClientRect()
  return { x: (x - r.left) / r.width, y: (y - r.top) / r.height }
}

/** The page at a place on the screen, and where on it */
export function pageUnder(stage: HTMLElement | null, x: number, y: number): { page: number; x: number; y: number } | null {
  for (const sheet of stage?.querySelectorAll<HTMLElement>('.pdf-page') ?? []) {
    const at = onSheet(sheet, x, y)
    if (at.x >= 0 && at.x <= 1 && at.y >= 0 && at.y <= 1) return { page: Number(sheet.dataset.page) - 1, ...at }
  }
  return null
}

export function usePdfSelection(stage: RefObject<HTMLElement | null>, drawn: PdfPages | null, onBegin: () => void) {
  /** From the word it began at to the one it reached */
  const [range, setRange] = useState<{ page: number; words: PdfWords; from: number; to: number } | null>(null)
  const press = useRef<Press | null>(null)
  const began = useRef(onBegin)
  began.current = onBegin

  const drop = useCallback(() => {
    clearTimeout(press.current?.timer)
    press.current = null
  }, [])
  const clear = useCallback(() => {
    drop()
    setRange(null)
  }, [drop])
  useEffect(() => drop, [drop])

  const begin = async (p: Press) => {
    const at = pageUnder(stage.current, p.x, p.y)
    if (!at || !drawn) return
    p.begun = true
    const words = drawn.wordsNow(at.page) ?? (await drawn.words(at.page).catch(() => null))
    // the finger was lifted, or moved on, while the page was being read
    if (press.current !== p) return
    if (!words?.words.length) {
      toast(words ? 'هذه الصفحة صورة، فلا كلمات فيها يمكن تمييزها.' : 'تعذّرت قراءة كلمات هذه الصفحة.')
      return
    }
    const word = wordAt(words, at.x, at.y, REACH)
    if (word < 0) {
      p.begun = false
      return
    }
    p.page = at.page
    p.words = words
    began.current()
    setRange({ page: at.page, words, from: word, to: word })
  }

  /** A press on the page; true when it takes hold of a handle */
  const down = (e: PointerEvent): boolean => {
    drop()
    const p: Press = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', dx: 0, dy: 0 }
    const handle = (e.target as Element).closest?.<HTMLElement>('.pdf-handle')
    if (handle && range) {
      const first = handle.dataset.end === 'start'
      const [s, last] = [Math.min(range.from, range.to), Math.max(range.from, range.to)]
      const { line } = range.words.words[first ? s : last]
      const sheet = sheetAt(stage.current, range.page)!.getBoundingClientRect()
      const r = handle.getBoundingClientRect()
      // the handle is above or below its word: the finger moves the word's own place
      p.dx = r.left + r.width / 2 - e.clientX
      p.dy = sheet.top + ((line.top + line.bottom) / 2 / range.words.h) * sheet.height - e.clientY
      Object.assign(p, { page: range.page, words: range.words, begun: true })
      setRange({ ...range, from: first ? last : s, to: first ? s : last })
      press.current = p
      return true
    }
    if (e.button !== 0) return false
    press.current = p
    if (p.touch) p.timer = setTimeout(() => void begin(p), HOLD)
    return false
  }

  /** True while it is taking words */
  const move = (e: PointerEvent): boolean => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return false
    if (!p.words) {
      const far = Math.hypot(e.clientX - p.x, e.clientY - p.y)
      if (p.touch && far > SHAKE) drop()
      else if (!p.touch && !p.begun && far > DRAG) void begin(p)
      return false
    }
    const sheet = sheetAt(stage.current, p.page!)
    if (!sheet) return false
    const at = onSheet(sheet, e.clientX + p.dx, e.clientY + p.dy)
    const to = wordNear(p.words, at.x, at.y)
    setRange((r) => (r && r.to !== to ? { ...r, to } : r))
    return true
  }

  /** True when it was taking words, or a mouse was dragged over blank paper: lifting it is not a tap */
  const up = (e: PointerEvent): boolean => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return false
    drop()
    return !!p.begun || (!p.touch && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 2 * DRAG)
  }

  /** Whether the finger is taking words now: the browser must not move the page with it */
  const taking = useCallback(() => !!press.current?.words, [])

  const selection = useMemo((): PdfSelection | null => {
    if (!range) return null
    const { s, e, boxes, text } = wordsBetween(range.words, range.from, range.to)
    return { page: range.page, s, e, boxes, text, ends: [range.words.words[s].line.dir, range.words.words[e - 1].line.dir] }
  }, [range])

  return { selection, down, move, up, drop, clear, taking }
}
