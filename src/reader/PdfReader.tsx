// The reader of a PDF: its own pages, one to a screen or two side by side on a wide one. Taps, swipes and keys turn them
// as in ReaderPage, which opens this in its place. Two fingers, or the buttons in the bottom bar, make a page larger; it
// then moves under the finger, and a tap on either side still turns it. A long press selects words (usePdfSelection), to
// highlight them: a highlight is a page and the boxes its words take on it.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PdfBoxes } from '../components/PdfBoxes'
import { QuoteSheet } from '../components/QuoteSheet'
import { num, pageOf, percent } from '../domain/format'
import { ZOOM_MAX, clampZoom, dotsWide, entryAt, fitPages, pdfProgress, spreadOf, type Size } from '../domain/pdf'
import { inBoxes } from '../domain/pdfWords'
import { paperFor } from '../domain/reading'
import { dirOf } from '../domain/text'
import type { Book, Dir, Highlight, HighlightColor } from '../domain/types'
import { drawPassage, openPdf, pageSize, type PdfDoc } from '../import/pdf'
import { countReading } from '../state/goal'
import { setUploadLang } from '../state/library'
import { useStore } from '../state/persisted'
import { bookmarksStore, highlightsStore, newId, positionsStore, prefsStore, settingsStore } from '../state/reading'
import { clearToast, toast, toastUndo } from '../state/toast'
import { useMediaQuery } from '../state/useMediaQuery'
import { HighlightSheet } from './HighlightSheet'
import { PdfPages } from './pdfPages'
import { PdfContentsSheet, PdfViewSheet } from './PdfSheets'
import { SelectionBar, copyQuote } from './SelectionBar'
import { pageUnder, usePdfSelection, type PdfSelection } from './usePdfSelection'
import { usePaperColor } from './usePaperColor'

/** What one press of a zoom button does */
const STEP = 1.4

const density = () => window.devicePixelRatio || 1

type OpenSheet = null | { kind: 'contents' } | { kind: 'view' } | { kind: 'highlight'; id: string; writing?: boolean } | { kind: 'quote'; text: string }

function PageView({ drawn, index, size, children }: { drawn: PdfPages; index: number; size: Size; children?: ReactNode }) {
  const holder = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const dots = dotsWide(size, density())
  useLayoutEffect(() => {
    let alive = true
    setFailed(false)
    const put = (canvas?: HTMLCanvasElement) => holder.current?.replaceChildren(...(canvas ? [canvas] : []))
    put(drawn.ready(index))
    drawn.draw(index, dots).then(
      (canvas) => alive && put(canvas),
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
    }
  }, [drawn, index, dots])
  return (
    <div className="pdf-page" role="img" aria-label={`صفحة ${num(index + 1)}`} data-page={index + 1} style={{ inlineSize: size.w, blockSize: size.h }}>
      <div ref={holder} />
      {failed && <p>تعذّر عرض هذه الصفحة.</p>}
      {children}
    </div>
  )
}

/** The highlights on a page, and the words selected on it with a handle at each end */
function PageMarks({ marks, selection }: { marks: Highlight[]; selection: PdfSelection | null }) {
  // the last one added is on top, as it is for a tap
  const colours = marks.map((h) => <PdfBoxes key={h.id} boxes={h.boxes!} className={`${h.c}${h.note ? ' noted' : ''}`} />)
  const at = (end: 'start' | 'end') => {
    const { boxes, ends } = selection!
    const [x, y, w, h] = end === 'start' ? boxes[0] : boxes[boxes.length - 1]
    const right = ends[end === 'start' ? 0 : 1] === (end === 'start' ? 'rtl' : 'ltr')
    return { insetInlineStart: `${(x + (right ? w : 0)) * 100}%`, insetBlockStart: `${(y + (end === 'start' ? 0 : h)) * 100}%` }
  }
  return (
    <>
      {marks.length > 0 && (
        <>
          {/* dark paper is a page turned over: under a highlight it is turned back, so its words are dark on the colour */}
          <div className="pdf-flip" dir="ltr">
            {colours}
          </div>
          <div className="pdf-marks" dir="ltr">
            {colours}
          </div>
        </>
      )}
      {selection && (
        <div className="pdf-sel" dir="ltr">
          <PdfBoxes boxes={selection.boxes} className="on" />
          <b className="pdf-handle" data-end="start" style={at('start')} />
          <b className="pdf-handle" data-end="end" style={at('end')} />
        </div>
      )}
    </>
  )
}

export default function PdfReader({ book, leave }: { book: Book; leave: () => void }) {
  const pages = book.pages ?? 1
  const toc = useMemo(() => book.toc ?? [], [book])
  const [params] = useSearchParams()
  const settings = useStore(settingsStore)
  const bookmarks = useStore(bookmarksStore)
  const highlights = useStore(highlightsStore)
  const paper = paperFor(settings, useMediaQuery('(prefers-color-scheme: dark)'))
  const [dir, setDir] = useState<Dir>(dirOf(book.lang))
  const [page, setPage] = useState(() => {
    // a highlight (?h=), a page (?ch=), or the saved place
    const asked = highlightsStore.get().find((h) => h.book === book.id && h.id === params.get('h'))?.ch ?? params.get('ch')
    const start = asked != null ? Number(asked) || 0 : (positionsStore.get()[book.id]?.ch ?? 0)
    return Math.min(Math.max(0, Math.floor(start)), pages - 1)
  })
  const [doc, setDoc] = useState<PdfDoc | null>(null)
  const [failed, setFailed] = useState<{ error: unknown } | null>(null)
  const [box, setBox] = useState<Size | null>(null)
  const [upright, setUpright] = useState(true)
  /** The pages on screen, once their sizes are known: until then the ones before stay */
  const [shown, setShown] = useState<{ indexes: number[]; sizes: Size[] } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [chrome, setChrome] = useState(false)
  const [sheet, setSheet] = useState<OpenSheet>(null)
  const stage = useRef<HTMLDivElement>(null)
  const spread = useRef<HTMLDivElement>(null)
  usePaperColor(stage, paper)

  // ---- the file ----
  useEffect(() => {
    let alive = true
    const { doc: opening, close } = openPdf(book.pdf!)
    opening
      .then(async (d) => {
        // the page after the cover tells an upright book from slides, which are shown one at a time
        const { w, h } = await pageSize(d, Math.min(1, d.numPages - 1))
        if (!alive) return
        setUpright(h > w)
        setDoc(d)
      })
      .catch((error: unknown) => alive && setFailed({ error }))
    return () => {
      alive = false
      close()
    }
  }, [book])
  const bookDir = dirOf(book.lang)
  const drawn = useMemo(() => doc && new PdfPages(doc, bookDir), [doc, bookDir])
  useEffect(() => () => drawn?.keep([]), [drawn])

  useEffect(() => {
    const before = document.title
    document.title = `${book.title} · صفحة`
    return () => {
      document.title = before
    }
  }, [book])
  useEffect(() => countReading(() => false), [])
  useEffect(() => {
    if (sheet) clearToast()
  }, [sheet])
  useEffect(() => {
    if (prefsStore.get().tip) return
    prefsStore.update((p) => ({ ...p, tip: true }))
    toast('اضغط على طرف الصفحة أو اسحبها للتقليب، واضغط وسطها لإظهار القائمة', 4200)
  }, [])

  // ---- what is on screen ----
  useLayoutEffect(() => {
    const el = stage.current!
    const measure = () => setBox((b) => (b?.w === el.offsetWidth && b.h === el.offsetHeight ? b : { w: el.offsetWidth, h: el.offsetHeight }))
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const two = upright && !!box && box.w >= 760 && box.w > box.h
  const onScreen = useMemo(() => spreadOf(page, pages, two), [page, pages, two])
  const last = onScreen[onScreen.length - 1]

  useEffect(() => {
    if (!doc) return
    let alive = true
    Promise.all(onScreen.map((i) => pageSize(doc, i))).then(
      (sizes) => alive && setShown({ indexes: onScreen, sizes }),
      (error: unknown) => alive && setFailed({ error }),
    )
    return () => {
      alive = false
    }
  }, [doc, onScreen])

  // the pages before and after are drawn once this one is, so turning to them is instant
  useEffect(() => {
    if (!doc || !drawn || !box || !shown) return
    let alive = true
    const first = shown.indexes[0]
    const end = shown.indexes[shown.indexes.length - 1]
    const near = [end + 1 < pages ? spreadOf(end + 1, pages, two) : [], first > 0 ? spreadOf(first - 1, pages, two) : []]
    drawn.keep([...shown.indexes, ...near.flat()])
    void (async () => {
      const fitted = fitPages(shown.sizes, box, zoom)
      await Promise.allSettled(shown.indexes.map((i, k) => drawn.draw(i, dotsWide(fitted[k], density()))))
      // their words too, so they are there when a finger rests on one
      if (alive) await Promise.allSettled(shown.indexes.map((i) => drawn.words(i)))
      for (const indexes of near) {
        if (!alive || !indexes.length) continue
        const sizes = await Promise.all(indexes.map((i) => pageSize(doc, i))).catch(() => null)
        if (!alive || !sizes) continue
        const fit = fitPages(sizes, box, zoom)
        await Promise.allSettled(indexes.map((i, k) => drawn.draw(i, dotsWide(fit[k], density()))))
      }
    })()
    return () => {
      alive = false
    }
  }, [doc, drawn, box, shown, zoom, pages, two])

  // a page turned to is read from its top
  useLayoutEffect(() => {
    if (stage.current) stage.current.scrollTop = 0
  }, [shown])

  // ---- the place ----
  const section = entryAt(toc, last)?.title ?? ''
  const pct = pdfProgress(last, pages)
  useEffect(() => {
    positionsStore.update((p) => ({ ...p, [book.id]: { ch: page, off: 0, pct, chTitle: section, left: 0, snip: '', at: Date.now() } }))
    prefsStore.update((p) => ({ ...p, last: book.id }))
  }, [book, page, pct, section])

  const goTo = useCallback((to: number) => setPage(Math.min(Math.max(0, to), pages - 1)), [pages])
  const turn = useCallback(
    (d: 1 | -1) => {
      const to = d === 1 ? last + 1 : onScreen[0] - 1
      if (to < 0 || to >= pages) return
      setPage(spreadOf(to, pages, two)[0])
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        // it comes from the side it is on in the book
        const from = (dir === 'rtl' ? -1 : 1) * d * 40
        spread.current?.animate([{ transform: `translateX(${from}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' })
      }
    },
    [last, onScreen, pages, two, dir],
  )

  // ---- zoom: what is under the fingers, or in the middle, stays where it is ----
  const anchor = useRef<{ fx: number; fy: number; x: number; y: number } | null>(null)
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  const zoomTo = useCallback((z: number, at?: { x: number; y: number }) => {
    const [el, inner] = [stage.current, spread.current]
    const next = clampZoom(z)
    if (!el || !inner || next === zoomRef.current) return
    const around = el.getBoundingClientRect()
    const x = at ? at.x - around.left : around.width / 2
    const y = at ? at.y - around.top : around.height / 2
    anchor.current = { fx: (el.scrollLeft + x - inner.offsetLeft) / inner.offsetWidth, fy: (el.scrollTop + y - inner.offsetTop) / inner.offsetHeight, x, y }
    setZoom(next)
  }, [])
  useLayoutEffect(() => {
    const [el, inner, a] = [stage.current, spread.current, anchor.current]
    anchor.current = null
    if (!el || !inner || !a) return
    el.scrollLeft = inner.offsetLeft + a.fx * inner.offsetWidth - a.x
    el.scrollTop = inner.offsetTop + a.fy * inner.offsetHeight - a.y
  }, [zoom])

  // ---- selecting words, and what is done with them ----
  const select = usePdfSelection(stage, drawn, () => {
    drag.current = null
    slide(0)
    clearToast()
    setChrome(false)
  })
  const { selection, drop: dropPress, clear: clearSelection, taking } = select
  useEffect(() => clearSelection(), [onScreen, clearSelection])
  const addHighlight = (c: HighlightColor, write = false) => {
    if (!selection) return
    const { page: ch, s, e, boxes, text } = selection
    const id = newId('h')
    highlightsStore.update((list) => [...list, { id, book: book.id, ch, chTitle: entryAt(toc, ch)?.title ?? '', s, e, boxes, text, c, at: Date.now() }])
    clearSelection()
    if (write) setSheet({ kind: 'highlight', id, writing: true })
    else toast('تمّ التمييز · تجده في «التمييزات»')
  }
  const passage = useCallback((h: Highlight) => (doc ? drawPassage(doc, h.ch, h.boxes!, density()) : Promise.reject(new Error('not open'))), [doc])

  // ---- taps, swipes and two fingers ----
  const drag = useRef<{ x: number; y: number; dx: number; on: boolean; id: number } | null>(null)
  const swallowClick = useRef(false)
  const slide = (dx: number) => {
    if (spread.current) spread.current.style.transform = dx ? `translateX(${dx}px)` : ''
  }
  useEffect(() => {
    const el = stage.current!
    let pinch: { from: number; x: number; y: number; ratio: number } | null = null
    const apart = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !spread.current) return
      e.preventDefault()
      drag.current = null
      dropPress()
      slide(0)
      swallowClick.current = true
      const x = (e.touches[0].clientX + e.touches[1].clientX) / 2
      const y = (e.touches[0].clientY + e.touches[1].clientY) / 2
      const r = spread.current.getBoundingClientRect()
      spread.current.style.transformOrigin = `${x - r.left}px ${y - r.top}px`
      pinch = { from: Math.max(1, apart(e.touches)), x, y, ratio: 1 }
    }
    const move = (e: TouchEvent) => {
      if (taking()) e.preventDefault()
      if (!pinch || e.touches.length !== 2 || !spread.current) return
      e.preventDefault()
      const z = zoomRef.current
      pinch.ratio = Math.min(ZOOM_MAX / z, Math.max(0.8 / z, apart(e.touches) / pinch.from))
      spread.current.style.transform = `scale(${pinch.ratio})`
    }
    const end = () => {
      if (!pinch) return
      const { ratio, x, y } = pinch
      pinch = null
      if (spread.current) spread.current.style.transform = spread.current.style.transformOrigin = ''
      zoomTo(zoomRef.current * ratio, { x, y })
    }
    // a computer's trackpad: two fingers there arrive as a wheel with Ctrl held
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      zoomTo(zoomRef.current * Math.exp(-Math.max(-50, Math.min(50, e.deltaY)) / 100), { x: e.clientX, y: e.clientY })
    }
    // not passive: these must stop the browser from zooming the whole app
    const opts = { passive: false }
    el.addEventListener('touchstart', start, opts)
    el.addEventListener('touchmove', move, opts)
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    el.addEventListener('wheel', wheel, opts)
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
      el.removeEventListener('wheel', wheel)
    }
  }, [zoomTo, taking, dropPress])

  const inBars = (t: EventTarget) => !!(t as Element).closest?.('.chrome-top, .chrome-bot, .selbar, .scrim')
  const onPointerDown = (e: PointerEvent) => {
    if (inBars(e.target) || !e.isPrimary) return
    swallowClick.current = false
    if (select.down(e) || selection) return
    // a page made larger moves under the finger instead
    if (e.pointerType === 'touch' && zoom === 1) drag.current = { x: e.clientX, y: e.clientY, dx: 0, on: false, id: e.pointerId }
  }
  const onPointerMove = (e: PointerEvent) => {
    if (select.move(e)) return
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const dx = e.clientX - d.x
    if (!d.on && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(e.clientY - d.y) * 1.3) d.on = true
    if (d.on) slide((d.dx = dx))
  }
  const onPointerUp = (e: PointerEvent) => {
    if (select.up(e)) swallowClick.current = true
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    drag.current = null
    if (!d.on) return
    swallowClick.current = true
    slide(0)
    if (Math.abs(d.dx) > Math.min(70, window.innerWidth * 0.18)) turn((dir === 'rtl' ? d.dx > 0 : d.dx < 0) ? 1 : -1)
  }
  const onPointerCancel = () => {
    drag.current = null
    dropPress()
    slide(0)
  }
  const onClick = (e: MouseEvent) => {
    if (inBars(e.target)) return
    if (swallowClick.current) {
      swallowClick.current = false
      return
    }
    if (selection) return clearSelection()
    const at = pageUnder(stage.current, e.clientX, e.clientY)
    const mark = at && highlights.filter((h) => h.book === book.id && h.ch === at.page && inBoxes(h.boxes ?? [], at.x, at.y)).pop()
    if (mark) return setSheet({ kind: 'highlight', id: mark.id })
    const x = e.clientX / window.innerWidth
    if (x >= 0.28 && x <= 0.72) return setChrome((c) => !c)
    if (chrome) return setChrome(false)
    turn((dir === 'rtl' ? x < 0.5 : x > 0.5) ? 1 : -1)
  }

  // ---- keys ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sheet || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement
      const el = stage.current!
      // down a page made larger first, then to the next
      const down = (d: 1 | -1) => {
        const room = d === 1 ? el.scrollHeight - el.clientHeight - el.scrollTop : el.scrollTop
        if (room > 2) el.scrollBy({ top: d * el.clientHeight * 0.85 })
        else turn(d)
      }
      if (e.key === 'ArrowLeft') turn(dir === 'rtl' ? 1 : -1)
      else if (e.key === 'ArrowRight') turn(dir === 'rtl' ? -1 : 1)
      else if (e.key === 'PageDown' || (e.key === ' ' && t.tagName !== 'BUTTON')) down(1)
      else if (e.key === 'PageUp') down(-1)
      else if (e.key === '+' || e.key === '=') zoomTo(zoomRef.current * STEP)
      else if (e.key === '-') zoomTo(zoomRef.current / STEP)
      else if (e.key === '0') zoomTo(1)
      else if (e.key === 'Escape') {
        if (selection) clearSelection()
        else if (chrome) setChrome(false)
        else leave()
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet, chrome, dir, turn, leave, zoomTo, selection, clearSelection])

  const here = bookmarks.find((m) => m.book === book.id && onScreen.includes(m.ch))
  const toggleBookmark = () => {
    if (here) {
      bookmarksStore.update((list) => list.filter((m) => m.id !== here.id))
      toastUndo('أُزيلت العلامة', () => bookmarksStore.update((list) => (list.some((m) => m.id === here.id) ? list : [...list, here])))
    } else {
      const text = `صفحة ${num(page + 1)}`
      bookmarksStore.update((list) => [...list, { id: newId('b'), book: book.id, ch: page, chTitle: section, off: 0, text, at: Date.now() }])
      toast('أُضيفت علامة على هذه الصفحة')
    }
  }

  const changeDir = (next: Dir) => {
    setDir(next)
    void setUploadLang(book.id, next === 'rtl' ? 'ar' : 'en').catch(() => toast('تعذّر حفظ الاتجاه.'))
  }

  if (failed) throw failed.error
  const pageText = pageOf(page + 1, pages)
  const bars = chrome && sheet?.kind !== 'view'
  const fitted = shown && box ? fitPages(shown.sizes, box, zoom) : null
  return (
    <div
      className={`reader pdf${bars ? ' chrome' : ''}${zoom > 1 ? ' zoomed' : ''}`}
      data-paper={paper}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      // the menu of a long press would come over the words being taken
      onContextMenu={(e) => selection && !inBars(e.target) && e.preventDefault()}
    >
      <div className="pdf-stage" ref={stage} dir="ltr" tabIndex={-1} aria-label={shown ? `${book.title}، ${pageText}` : 'جارٍ فتح الكتاب'}>
        <div className="pdf-spread" ref={spread} dir={dir}>
          {drawn &&
            fitted &&
            shown?.indexes.map((i, k) => (
              <PageView key={i} drawn={drawn} index={i} size={fitted[k]}>
                <PageMarks marks={highlights.filter((h) => h.book === book.id && h.ch === i && h.boxes)} selection={selection?.page === i ? selection : null} />
              </PageView>
            ))}
        </div>
      </div>
      {here && <div className="ribbon" aria-hidden="true" />}
      <div className="status">
        <span>{pageText}</span>
        <span>{percent(pct)}</span>
      </div>

      <div className="chrome-top" inert={!bars}>
        <button type="button" className="icon-btn" onClick={leave} aria-label="رجوع إلى المكتبة">
          <Icon name="back" />
        </button>
        <div className="chrome-title" dir="auto">
          {book.title}
        </div>
        <button type="button" className="icon-btn" onClick={() => setSheet({ kind: 'contents' })} aria-label="المحتويات والعلامات والتمييزات">
          <Icon name="list" />
        </button>
        <button type="button" className="icon-btn" onClick={() => setSheet({ kind: 'view' })} aria-label="عرض الصفحات">
          <Icon name="paper" />
        </button>
        <button type="button" className="icon-btn" onClick={toggleBookmark} aria-pressed={!!here} aria-label="علامة على هذه الصفحة">
          <Icon name="bookmark" />
        </button>
      </div>
      <div className="chrome-bot" inert={!bars}>
        <div className="row">
          <b dir="auto">{section}</b>
          <span className="grow" />
          <span>
            {pageText} · {percent(pct)}
          </span>
        </div>
        <div className="row">
          <button type="button" className="icon-btn" onClick={() => zoomTo(zoom / STEP)} disabled={zoom === 1} aria-label="تصغير الصفحة">
            <Icon name="zoomOut" />
          </button>
          <input type="range" min={1} max={pages} value={page + 1} onChange={(e) => goTo(Number(e.target.value) - 1)} aria-label="الصفحة في الكتاب" aria-valuetext={pageText} />
          <button type="button" className="icon-btn" onClick={() => zoomTo(zoom * STEP)} disabled={zoom === ZOOM_MAX} aria-label="تكبير الصفحة">
            <Icon name="zoomIn" />
          </button>
        </div>
      </div>

      {selection && (
        <SelectionBar
          onColor={(c) => addHighlight(c)}
          onNote={() => addHighlight('y', true)}
          onShare={selection.text ? () => (clearSelection(), setSheet({ kind: 'quote', text: selection.text })) : undefined}
          onCopy={selection.text ? () => void copyQuote(selection.text, book.title).then(clearSelection) : undefined}
        />
      )}

      {sheet?.kind === 'contents' && (
        <PdfContentsSheet
          book={{ ...book, lang: dir === 'rtl' ? 'ar' : 'en' }}
          page={last}
          draw={passage}
          onGo={(to) => {
            setSheet(null)
            setChrome(false)
            goTo(to)
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === 'view' && <PdfViewSheet dir={dir} onDir={changeDir} onClose={() => setSheet(null)} />}
      {sheet?.kind === 'highlight' && (
        <HighlightSheet id={sheet.id} dir={dir} draw={passage} writing={sheet.writing} onShare={(text) => setSheet({ kind: 'quote', text })} onDone={() => setSheet(null)} />
      )}
      {sheet?.kind === 'quote' && <QuoteSheet text={sheet.text} book={book} onClose={() => setSheet(null)} />}
    </div>
  )
}
