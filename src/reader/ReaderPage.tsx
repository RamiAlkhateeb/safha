// The reader (/read/:bookId). The page fills the screen; a tap in the middle shows the bars, a tap on either side or a
// swipe turns the page (for an Arabic book the next page is on the left, as in a printed Arabic book). Selecting text
// offers highlight colours and Copy. Settings, contents and highlights open in sheets.
import { Suspense, lazy, useCallback, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent, type PointerEvent } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BUY } from '../components/BuyLink'
import { DOWNLOAD, pdfUrl } from '../components/DownloadLink'
import { Icon } from '../components/Icon'
import { QuoteSheet } from '../components/QuoteSheet'
import { duration, pageOf, percent } from '../domain/format'
import { FACES, LINE_HEIGHTS, MARGINS, TEXT_SIZES, bookProgress, minutesLeft, paperFor } from '../domain/reading'
import { RATES, rateName } from '../domain/speech'
import { around } from '../domain/places'
import { dirOf, firstWords } from '../domain/text'
import type { Book, Highlight, HighlightColor, Sample } from '../domain/types'
import { loadBook } from '../state/books'
import { countReading } from '../state/goal'
import { useStore } from '../state/persisted'
import { bookmarksStore, highlightsStore, newId, positionsStore, prefsStore, settingsStore } from '../state/reading'
import { clearToast, toast, toastAction, toastUndo } from '../state/toast'
import { useMediaQuery } from '../state/useMediaQuery'
import { ContentsSheet, type ContentsTab } from './ContentsSheet'
import { Paginator } from './engine'
import { followEdits } from './follow'
import { HighlightSheet } from './HighlightSheet'
import { BookPages } from './pages'
import { canSpeak, useSpeech } from './useSpeech'
import { TextSheet } from './TextSheet'
import { usePaperColor } from './usePaperColor'

// with the PDF library, which only a PDF needs
const PdfReader = lazy(() => import('./PdfReader'))

type OpenSheet = null | { kind: 'text' } | { kind: 'contents'; tab: ContentsTab } | { kind: 'highlight'; id: string; writing?: boolean } | { kind: 'quote'; text: string }

const COLORS: { c: HighlightColor; label: string }[] = [
  { c: 'y', label: 'تمييز بالأصفر' },
  { c: 'g', label: 'تمييز بالأخضر' },
  { c: 'b', label: 'تمييز بالأزرق' },
  { c: 'p', label: 'تمييز بالوردي' },
]

const marksKey = (marks: Highlight[]) => marks.map((h) => `${h.id}:${h.c}:${h.s}:${h.e}:${h.note ? 1 : 0}`).join()

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

function chapterHTML(book: Book, i: number): string {
  const c = book.chapters[i]
  let html = `<div class="chap"><div>${esc(c.title)}</div></div>${c.html}`
  if (i === book.chapters.length - 1) {
    html += book.sample
      ? sampleEnd(book.sample)
      : book.excerpt
        ? '<div class="endnote"><b>نهاية المختارات</b>هذه مختارات من الكتاب، وسيُضاف نصّه الكامل لاحقًا.</div>'
        : `<div class="endnote"><b>تمّ الكتاب</b>${esc(book.title)}${book.download ? pdfLink(book) : ''}</div>`
  }
  return html
}

/** A whole free book ends with a way to keep it */
const pdfLink = ({ id, title }: Book) => `<a class="go solid" href="${pdfUrl(id)}" download="${esc(title)}.pdf">${DOWNLOAD}</a>`

/** The page after a sample's last chapter: what the full book adds, and the way to it */
const sampleEnd = ({ rest, shop }: Sample) =>
  `<div class="endnote sample"><b>انتهى الجزء المجاني</b>بقي في الكتاب الكامل:<ul>${rest.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` +
  `<a class="go solid" href="${esc(shop)}" target="_blank" rel="noopener">${BUY}</a></div>`

export default function ReaderPage() {
  const { bookId = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { key: visit } = useLocation()
  const settings = useStore(settingsStore)
  const prefs = useStore(prefsStore)
  const bookmarks = useStore(bookmarksStore)
  const highlights = useStore(highlightsStore)
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
  const [book, setBook] = useState<Book | null | undefined>(undefined)
  /** Why the book could not be loaded: thrown on render, for the router's error screen */
  const [failed, setFailed] = useState<{ error: unknown } | null>(null)
  /** A PDF, which PdfReader shows; `book` then stays undefined, and nothing here runs */
  const [pdf, setPdf] = useState<Book | null>(null)
  const [ch, setCh] = useState(0)
  const [chrome, setChrome] = useState(false)
  const [sheet, setSheet] = useState<OpenSheet>(null)
  // A sheet covers the bottom of the screen, so a message still showing there goes
  useEffect(() => {
    if (sheet) clearToast()
  }, [sheet])
  const [selecting, setSelecting] = useState(false)
  const [, setTick] = useState(0)

  const stageRef = useRef<HTMLDivElement>(null)
  const flowRef = useRef<HTMLDivElement>(null)
  const engine = useRef<Paginator | null>(null)
  const bookPages = useRef<BookPages | null>(null)
  /** The chapter in the engine now: for a moment after a turn into the next one, `ch` is already ahead of it */
  const laidOut = useRef(0)
  const chRef = useRef(0)
  chRef.current = ch
  const pending = useRef<{ off?: number; end?: boolean }>({})
  const lastSel = useRef<{ s: number; e: number; text: string } | null>(null)
  /** The highlights painted on the page, as a key (marksKey): when the store changes, the chapter is painted again */
  const painted = useRef('')
  const dir = dirOf(book?.lang)

  // Leaving goes back to the library the book was opened from, so the Back button there does not open the book again. A
  // book opened from its address (its visit has the key "default") has no library behind it: the library replaces it
  const leaving = useRef(false)
  const leave = useCallback(() => {
    if (leaving.current) return
    leaving.current = true
    if (visit === 'default') void navigate('/', { replace: true })
    else void navigate(-1)
  }, [visit, navigate])

  // ---- open the book at its saved place (or at a highlight, ?h=, or at ?ch=&off=) ----
  useEffect(() => {
    let alive = true
    setBook(undefined)
    setPdf(null)
    setFailed(null)
    const opened = (b: Book | null) => {
      if (!alive) return
      if (!b) return setBook(null)
      if (b.pdf) return setPdf(b)
      followEdits(b, (i) => chapterHTML(b, i))
      const saved = positionsStore.get()[b.id]
      const qch = params.get('ch')
      const mark = highlightsStore.get().find((h) => h.book === b.id && h.id === params.get('h'))
      const start = mark
        ? { ch: mark.ch, off: mark.s }
        : qch != null
          ? { ch: Number(qch) || 0, off: Number(params.get('off')) || 0 }
          : (saved ?? { ch: 0, off: 0 })
      pending.current = { off: start.off }
      setCh(Math.min(Math.max(0, Math.floor(start.ch)), b.chapters.length - 1))
      setBook(b)
      prefsStore.update((p) => ({ ...p, last: b.id }))
    }
    loadBook(bookId).then(opened, (error: unknown) => alive && setFailed({ error }))
    return () => {
      alive = false
    }
    // the query string only picks the first place; later changes to it don't move the reader
  }, [bookId])

  useEffect(() => {
    if (!book) return
    const before = document.title
    document.title = `${book.title} · صفحة`
    return () => {
      document.title = before
    }
  }, [book])

  const paper = paperFor(settings, prefersDark)
  usePaperColor(stageRef, paper, book === null)

  // ---- reading aloud, and the time read ----
  const nextChapter = useCallback(() => {
    if (!book || chRef.current >= book.chapters.length - 1) return false
    pending.current = { off: 0 }
    setCh(chRef.current + 1)
    return true
  }, [book])
  const speech = useSpeech({ engine, lang: book?.lang ?? 'ar', chapter: useCallback(() => laidOut.current, []), nextChapter })
  const { playing } = speech
  useEffect(() => (book ? countReading(playing) : undefined), [book, playing])
  const changeRate = () => {
    prefsStore.update((p) => ({ ...p, rate: RATES[(RATES.findIndex((x) => x === p.rate) + 1) % RATES.length] }))
    speech.again()
  }

  // ---- what the engine reports after every layout and page turn ----
  /** The place this page saved last */
  const wrote = useRef<{ ch: number; off: number } | null>(null)
  const onChange = useRef(() => {})
  onChange.current = () => {
    const e = engine.current
    if (!e || !book) return
    const c = book.chapters[chRef.current]
    const frac = e.fraction()
    wrote.current = { ch: chRef.current, off: e.off }
    positionsStore.update((p) => ({
      ...p,
      [book.id]: {
        ch: chRef.current,
        off: e.off,
        pct: bookProgress(book.chapters, chRef.current, frac),
        chTitle: c.title,
        left: minutesLeft(c.words, frac, dir),
        snip: firstWords(e.textFrom(e.off, 300), 18),
        at: Date.now(),
      },
    }))
    bookPages.current?.update()
    speech.moved()
    setTick((t) => t + 1)
  }

  useEffect(() => {
    if (!book || !stageRef.current || !flowRef.current) return
    const paginator = new Paginator(stageRef.current, flowRef.current, dirOf(book.lang), () => onChange.current())
    engine.current = paginator
    bookPages.current = new BookPages(paginator, (i) => chapterHTML(book, i), book.chapters.length, () => setTick((t) => t + 1))
    return () => {
      bookPages.current?.stop()
      bookPages.current = null
      engine.current = null
    }
  }, [book])

  const relayout = useCallback((opts: { off?: number; end?: boolean } = {}) => {
    const s = settingsStore.get()
    engine.current?.layout({ mode: s.mode, margin: MARGINS[s.margin], keep: opts.off, end: opts.end })
  }, [])

  const relayoutSoon = useRef<() => void>(() => {})
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  relayoutSoon.current = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => relayout(), 120)
  }

  const showChapter = useCallback(
    (opts: { off?: number; end?: boolean } = {}) => {
      const e = engine.current
      if (!e || !book) return
      e.setContent(chapterHTML(book, chRef.current))
      laidOut.current = chRef.current
      const marks = highlightsStore.get().filter((h) => h.book === book.id && h.ch === chRef.current)
      for (const h of marks) e.mark(h.s, h.e, `hl ${h.c}${h.note ? ' noted' : ''}`, h.id)
      painted.current = marksKey(marks)
      e.flow.querySelectorAll('img').forEach((img) => img.complete || img.addEventListener('load', () => relayoutSoon.current(), { once: true }))
      setSelecting(false)
      relayout(opts)
    },
    [book, relayout],
  )

  useEffect(() => {
    if (!book) return
    showChapter(pending.current)
    pending.current = {}
  }, [book, ch, showChapter])

  // a highlight added, recoloured, removed or put back (Undo, or another tab) is painted at once, keeping the place
  const shownMarks = marksKey(highlights.filter((h) => h.book === book?.id && h.ch === ch))
  useEffect(() => {
    if (engine.current && shownMarks !== painted.current) showChapter({ off: engine.current.off })
  }, [shownMarks, showChapter])

  // a new size, face, spacing, margin or layout keeps the first letter of the page on screen
  useEffect(() => {
    if (engine.current) relayout()
  }, [settings.size, settings.face, settings.lh, settings.margin, settings.justify, settings.mode, relayout])

  useEffect(() => {
    const again = () => relayoutSoon.current()
    window.addEventListener('resize', again)
    document.fonts?.addEventListener('loadingdone', again)
    return () => {
      window.removeEventListener('resize', again)
      document.fonts?.removeEventListener('loadingdone', again)
    }
  }, [])

  useEffect(() => {
    if (book && !prefsStore.get().tip) {
      prefsStore.update((p) => ({ ...p, tip: true }))
      toast('اضغط على طرف الصفحة أو اسحبها للتقليب، واضغط وسطها لإظهار القائمة', 4200)
    }
  }, [book])

  // ---- moving around ----
  const goTo = useCallback(
    (i: number, off = 0, end = false) => {
      if (!book) return
      const next = Math.max(0, Math.min(i, book.chapters.length - 1))
      pending.current = { off, end }
      if (next === chRef.current) {
        showChapter(pending.current)
        pending.current = {}
      } else setCh(next)
    },
    [book, showChapter],
  )

  const turn = useCallback(
    (d: 1 | -1) => {
      const e = engine.current
      if (!e || !book) return
      setSelecting(false)
      const edge = e.turn(d)
      if (edge === 'next' && chRef.current < book.chapters.length - 1) goTo(chRef.current + 1)
      else if (edge === 'prev' && chRef.current > 0) goTo(chRef.current - 1, 0, true)
    },
    [book, goTo],
  )

  // read on another device since: the page stays, and offers to go there
  useEffect(() => {
    if (!book) return
    return positionsStore.subscribe(() => {
      const [mine, now] = [wrote.current, positionsStore.get()[book.id]]
      if (!mine || !now || document.hidden || (now.ch === mine.ch && now.off === mine.off)) return
      wrote.current = null
      toastAction(`تابعت القراءة على جهاز آخر: ${now.chTitle}`, 'انتقل إليه', () => goTo(now.ch, now.off), 10_000)
    })
  }, [book, goTo])

  // ---- taps and swipes ----
  const drag = useRef<{ x: number; y: number; dx: number; on: boolean; id: number } | null>(null)
  const swallowClick = useRef(false)
  const hadSelection = useRef(false)
  const inBars = (t: EventTarget) => !!(t as Element).closest?.('.chrome-top, .chrome-bot, .selbar, .speakbar, .status button, .scrim, .endnote a')

  const onPointerDown = (e: PointerEvent) => {
    swallowClick.current = false
    hadSelection.current = !!engine.current?.selection()
    if (inBars(e.target)) return
    if (e.pointerType === 'touch' && settings.mode === 'pages' && !hadSelection.current) {
      drag.current = { x: e.clientX, y: e.clientY, dx: 0, on: false, id: e.pointerId }
    }
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.on && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3 && !engine.current?.selection()) d.on = true
    if (d.on) {
      d.dx = dx
      engine.current?.drag(dx)
    }
  }
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    drag.current = null
    if (!d.on) return
    swallowClick.current = true
    const forward = dir === 'rtl' ? d.dx > 0 : d.dx < 0
    const far = Math.abs(d.dx) > Math.min(70, window.innerWidth * 0.18)
    if (far) turn(forward ? 1 : -1)
    else engine.current?.go(engine.current.page)
  }
  const onPointerCancel = () => {
    if (drag.current?.on) engine.current?.go(engine.current.page)
    drag.current = null
  }
  const onClick = (e: MouseEvent) => {
    if (inBars(e.target)) return
    if (swallowClick.current) {
      swallowClick.current = false
      return
    }
    if (hadSelection.current || engine.current?.selection()) return
    const mark = (e.target as Element).closest('mark[data-h]') as HTMLElement | null
    if (mark?.dataset.h) return setSheet({ kind: 'highlight', id: mark.dataset.h })
    const x = e.clientX / window.innerWidth
    if (settings.mode === 'pages' && (x < 0.28 || x > 0.72)) {
      if (chrome) return setChrome(false)
      const onRight = x > 0.72
      turn((dir === 'rtl' ? !onRight : onRight) ? 1 : -1)
    } else setChrome((c) => !c)
  }

  // ---- keys: arrows follow the book's direction ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!book || sheet || e.defaultPrevented) return
      const t = e.target as HTMLElement
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && (t as HTMLInputElement).type !== 'range') return
      const pages = settingsStore.get().mode === 'pages'
      if (e.key === 'ArrowLeft' && pages) turn(dir === 'rtl' ? 1 : -1)
      else if (e.key === 'ArrowRight' && pages) turn(dir === 'rtl' ? -1 : 1)
      else if (e.key === 'PageDown' || (e.key === ' ' && t.tagName !== 'BUTTON')) turn(1)
      else if (e.key === 'PageUp') turn(-1)
      else if (e.key === 'Escape') {
        if (engine.current?.selection()) getSelection()?.removeAllRanges()
        else if (chrome) setChrome(false)
        else leave()
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [book, sheet, chrome, dir, turn, leave])

  // ---- selection: the bar appears while text is selected ----
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined
    const onSel = () => {
      clearTimeout(t)
      t = setTimeout(() => {
        const s = engine.current?.selection() ?? null
        setSelecting(!!s)
        if (s) {
          lastSel.current = s
          setChrome(false)
        }
      }, 180)
    }
    document.addEventListener('selectionchange', onSel)
    return () => {
      clearTimeout(t)
      document.removeEventListener('selectionchange', onSel)
    }
  }, [])

  // scroll mode reports its place as the page scrolls
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let t: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      if (settingsStore.get().mode !== 'scroll') {
        if (stage.scrollLeft || stage.scrollTop) stage.scrollLeft = stage.scrollTop = 0 // a drag-selection can scroll it
        return
      }
      clearTimeout(t)
      t = setTimeout(() => engine.current?.scrolled(), 120)
    }
    stage.addEventListener('scroll', onScroll, { passive: true })
    return () => stage.removeEventListener('scroll', onScroll)
  }, [book])

  // The shop's link can be reached with Tab from any page of its chapter: its page is turned to, or it would be focused
  // out of sight
  const onFocus = (ev: FocusEvent) => {
    const e = engine.current
    if (e && settings.mode === 'pages' && (ev.target as Element).closest('.endnote a') && e.page < e.pages - 1) e.go(e.pages - 1, false)
  }

  const currentSelection = () => engine.current?.selection() ?? lastSel.current
  const addHighlight = (c: HighlightColor, write = false) => {
    const s = currentSelection()
    if (!s || !book) return
    const near = around(engine.current?.flow.textContent ?? '', s.s, s.e)
    const id = newId('h')
    highlightsStore.update((list) => [
      ...list,
      { id, book: book.id, ch, chTitle: book.chapters[ch].title, s: s.s, e: s.e, text: s.text, near, c, at: Date.now() },
    ])
    getSelection()?.removeAllRanges()
    lastSel.current = null
    if (write) {
      setSelecting(false)
      setSheet({ kind: 'highlight', id, writing: true })
    } else toast('تمّ التمييز · تجده في «التمييزات»')
  }
  const shareQuote = () => {
    const s = currentSelection()
    if (!s) return
    getSelection()?.removeAllRanges()
    setSelecting(false)
    setSheet({ kind: 'quote', text: s.text })
  }
  const copy = async () => {
    const s = currentSelection()
    if (!s || !book) return
    try {
      await navigator.clipboard.writeText(`«${s.text}» — ${book.title}`)
      toast('نُسخ النص مع اسم الكتاب')
    } catch {
      toast('النسخ غير مسموح هنا')
    }
    getSelection()?.removeAllRanges()
    setSelecting(false)
  }

  const e = engine.current
  const here = book && e ? bookmarks.find((m) => m.book === book.id && m.ch === ch && e.isOnScreen(m.off)) : undefined
  const toggleBookmark = () => {
    if (!book || !e) return
    if (here) {
      bookmarksStore.update((list) => list.filter((m) => m.id !== here.id))
      toastUndo('أُزيلت العلامة', () => bookmarksStore.update((list) => (list.some((m) => m.id === here.id) ? list : [...list, here])))
    } else {
      const text = firstWords(e.textFrom(e.off, 300), 16)
      bookmarksStore.update((list) => [...list, { id: newId('b'), book: book.id, ch, chTitle: book.chapters[ch].title, off: e.off, text, at: Date.now() }])
      toast('أُضيفت علامة على هذه الصفحة')
    }
  }

  if (failed) throw failed.error
  if (book === null) {
    return (
      <div className="missing">
        <h1>لم نجد هذا الكتاب</h1>
        <p>ربما حُذف من هذا الجهاز.</p>
        <button type="button" className="go solid" onClick={leave}>
          إلى المكتبة
        </button>
      </div>
    )
  }

  if (pdf) {
    return (
      <Suspense fallback={<div className="reader" data-paper={paper} />}>
        <PdfReader key={pdf.id} book={pdf} leave={leave} />
      </Suspense>
    )
  }

  const chapter = book?.chapters[ch]
  const frac = e?.fraction() ?? 0
  const pageText = settings.mode === 'scroll' ? `${percent(frac)} من الفصل` : pageOf((e?.page ?? 0) + 1, e?.pages ?? 1)
  // the corner: the page in the chapter, the time left in it, or the page in the whole book (none in scroll mode)
  const inBook = settings.mode === 'pages' ? bookPages.current?.at(laidOut.current) : null
  const statusLines: (string | null)[] =
    book && chapter
      ? [
          settings.mode === 'pages' ? `${pageText} في الفصل` : pageText,
          `${duration(minutesLeft(chapter.words, frac, dir))} حتى نهاية الفصل`,
          settings.mode === 'pages' ? (inBook ? `${pageOf(inBook.page, inBook.pages)} في الكتاب` : 'جارٍ عدّ صفحات الكتاب…') : null,
        ]
      : ['']
  const shownStatus = statusLines[prefs.status % 3] != null ? prefs.status % 3 : 0
  const nextStatus = () => {
    let next = (shownStatus + 1) % 3
    if (statusLines[next] == null) next = (next + 1) % 3
    prefsStore.update((p) => ({ ...p, status: next }))
  }
  const pct = book ? percent(bookProgress(book.chapters, ch, frac)) : ''
  // the text sheet shows the page as it will read, without the bars (they come back when it closes)
  const bars = chrome && sheet?.kind !== 'text'
  const style = {
    '--face': FACES[settings.face].family,
    '--fs': `${TEXT_SIZES[settings.size]}px`,
    '--lh': String(LINE_HEIGHTS[settings.lh]),
    '--m': `${MARGINS[settings.margin]}px`,
  } as CSSProperties

  return (
    <div
      className={`reader${bars ? ' chrome' : ''}${settings.mode === 'scroll' ? ' scroll' : ''}`}
      data-paper={paper}
      style={style}
      onClick={onClick}
      onFocus={onFocus}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <div className="runhead" aria-hidden="true">
        <span dir={dir}>{chapter?.title}</span>
      </div>
      <div className="stage" ref={stageRef} tabIndex={-1} aria-label={book ? `${book.title}، ${chapter?.title ?? ''}` : 'جارٍ فتح الكتاب'}>
        <div className={`flow${settings.justify ? ' justify' : ''}`} ref={flowRef} dir={dir} lang={book?.lang} />
      </div>
      {here && <div className="ribbon" aria-hidden="true" />}
      <div className="status">
        <button type="button" onClick={nextStatus} title="اضغط للتبديل">
          {statusLines[shownStatus]}
        </button>
        <span>{pct}</span>
      </div>

      <div className="chrome-top" inert={!bars}>
        <button type="button" className="icon-btn" onClick={leave} aria-label="رجوع إلى المكتبة">
          <Icon name="back" />
        </button>
        <div className="chrome-title" dir="auto">
          {book?.title}
        </div>
        <button type="button" className="icon-btn" onClick={() => setSheet({ kind: 'contents', tab: 'toc' })} aria-label="المحتويات والعلامات والتمييزات">
          <Icon name="list" />
        </button>
        <button type="button" className="icon-btn" onClick={() => setSheet({ kind: 'text' })} aria-label="إعدادات النص والصفحة">
          <Icon name="type" />
        </button>
        <button type="button" className="icon-btn" onClick={toggleBookmark} aria-pressed={!!here} aria-label="علامة على هذه الصفحة">
          <Icon name="bookmark" />
        </button>
      </div>
      <div className="chrome-bot" inert={!bars}>
        <div className="row">
          <b dir="auto">{chapter?.title}</b>
          <span className="grow" />
          <span>
            {pageText} · {pct}
          </span>
          {canSpeak && (
            <button
              type="button"
              className="text-btn listen"
              onClick={() => {
                if (speech.state !== 'off') return speech.stop()
                setChrome(false)
                speech.start()
              }}
            >
              <Icon name="listen" size={18} />
              {speech.state === 'off' ? 'استمع' : 'أوقف الصوت'}
            </button>
          )}
        </div>
        <div className="row">
          <button type="button" className="icon-btn" onClick={() => goTo(ch - 1)} disabled={ch === 0} aria-label="الفصل السابق">
            <Icon name="prevChapter" />
          </button>
          <input
            type="range"
            min={1}
            max={e?.pages ?? 1}
            value={(e?.page ?? 0) + 1}
            disabled={settings.mode === 'scroll'}
            onChange={(ev) => e?.go(Number(ev.target.value) - 1, false)}
            aria-label="الصفحة في الفصل"
            aria-valuetext={pageText}
          />
          <button type="button" className="icon-btn" onClick={() => goTo(ch + 1)} disabled={!book || ch >= book.chapters.length - 1} aria-label="الفصل التالي">
            <Icon name="nextChapter" />
          </button>
        </div>
      </div>

      {speech.state !== 'off' && (
        <div className="speakbar" role="toolbar" aria-label="القراءة بالصوت" inert={bars}>
          <button type="button" className="text-btn" onClick={changeRate} aria-label={`السرعة ${rateName(prefs.rate)}`}>
            {rateName(prefs.rate)}
          </button>
          <button type="button" className="icon-btn" onClick={() => speech.skip(-1)} aria-label="الجملة السابقة">
            <Icon name="before" />
          </button>
          <button type="button" className="icon-btn" onClick={speech.toggle} aria-label={speech.state === 'playing' ? 'أوقف مؤقتًا' : 'تابع القراءة'}>
            <Icon name={speech.state === 'playing' ? 'pause' : 'play'} />
          </button>
          <button type="button" className="icon-btn" onClick={() => speech.skip(1)} aria-label="الجملة التالية">
            <Icon name="after" />
          </button>
          <button type="button" className="icon-btn" onClick={speech.stop} aria-label="إنهاء القراءة بالصوت">
            <Icon name="close" />
          </button>
        </div>
      )}

      {selecting && (
        <div className="selbar" role="toolbar" aria-label="النص المحدّد" onPointerDown={(ev) => ev.preventDefault()}>
          {COLORS.map(({ c, label }) => (
            <button key={c} type="button" className={`dot ${c}`} aria-label={label} onClick={() => addHighlight(c)} />
          ))}
          <span className="grow" />
          <button type="button" className="sel-btn" onClick={() => addHighlight('y', true)} aria-label="اكتب ملاحظة" title="اكتب ملاحظة">
            <Icon name="note" size={20} />
          </button>
          <button type="button" className="sel-btn" onClick={shareQuote} aria-label="شارك صورة" title="شارك صورة">
            <Icon name="picture" size={20} />
          </button>
          <button type="button" className="sel-btn" onClick={copy} aria-label="نسخ" title="نسخ">
            <Icon name="copy" size={20} />
          </button>
        </div>
      )}

      {book && sheet?.kind === 'text' && <TextSheet dir={dir} onClose={() => setSheet(null)} />}
      {book && sheet?.kind === 'contents' && (
        <ContentsSheet
          book={book}
          ch={ch}
          tab={sheet.tab}
          onTab={(tab) => setSheet({ kind: 'contents', tab })}
          onGo={(i, off) => {
            setSheet(null)
            setChrome(false)
            goTo(i, off)
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {book && sheet?.kind === 'highlight' && (
        <HighlightSheet
          id={sheet.id}
          dir={dir}
          writing={sheet.writing}
          onShare={(text) => setSheet({ kind: 'quote', text })}
          onDone={() => setSheet(null)}
        />
      )}
      {book && sheet?.kind === 'quote' && <QuoteSheet text={sheet.text} book={book} onClose={() => setSheet(null)} />}
    </div>
  )
}
