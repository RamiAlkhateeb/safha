// The library (/): the book you're reading on a band in its cover's colour, then your added books and the free books,
// and a tab with every highlight.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SEEDS } from '../books/catalog'
import { Cover } from '../components/Cover'
import { Icon } from '../components/Icon'
import { Logo } from '../components/Logo'
import { coverColors } from '../domain/cover'
import { duration, percent } from '../domain/format'
import { isFinished } from '../domain/reading'
import { dirOf } from '../domain/text'
import type { BookMeta, Position } from '../domain/types'
import { dropFromCache } from '../state/books'
import { getUpload, removeUpload, saveUpload, useUploads } from '../state/library'
import { useStore } from '../state/persisted'
import { offerUpdate, useUpdateReady } from '../state/pwa'
import { bookmarksStore, forgetBook, highlightsStore, positionsStore, prefsStore } from '../state/reading'
import { clearToast, toast, toastUndo } from '../state/toast'
import { DeleteSheet } from './DeleteSheet'
import { ImportSheet } from './ImportSheet'
import { InstallHint } from './InstallHint'

export default function LibraryPage() {
  const { books: uploads } = useUploads()
  const positions = useStore(positionsStore)
  const prefs = useStore(prefsStore)
  const highlights = useStore(highlightsStore)
  const bookmarks = useStore(bookmarksStore)
  const [tab, setTab] = useState<'books' | 'highlights'>('books')
  const [importing, setImporting] = useState(false)
  const all = [...uploads, ...SEEDS]
  const current = all.find((b) => b.id === prefs.last) ?? SEEDS[0]
  const kept = uploads.length > 0 || highlights.length > 0 || bookmarks.length > 0 || Object.keys(positions).length > 0

  // a new version of the app is offered here, never over a page being read
  const updateReady = useUpdateReady()
  useEffect(() => {
    if (updateReady) offerUpdate()
  }, [updateReady])

  const mine = (
    <section aria-labelledby="mine-h">
      <h2 className="shelf-title" id="mine-h">أضفتها أنت</h2>
      <p className="shelf-note">
        {uploads.length ? 'ملفات EPUB أو Markdown محفوظة على هذا الجهاز.' : 'افتح ملف EPUB أو Markdown واقرأه هنا كتابًا.'}
      </p>
      <div className="shelf">
        {uploads.map((b) => (
          <BookCard key={b.id} book={b} pos={positions[b.id]} />
        ))}
        <button type="button" className="add-tile" onClick={() => setImporting(true)}>
          <Icon name="plus" size={30} />
          أضف ملف EPUB أو Markdown
        </button>
      </div>
    </section>
  )

  return (
    <div className="library">
      <header className="topbar">
        <div className="brand">
          <Logo />
          صفحة
        </div>
        <button type="button" className="add-btn" onClick={() => setImporting(true)}>
          <Icon name="plus" size={18} />
          أضف كتابًا
        </button>
      </header>

      <Hero book={current} pos={positions[current.id]} />

      <main className="wrap">
        <InstallHint kept={kept} />
        <div className="tabs" role="tablist" aria-label="عرض المكتبة">
          <button role="tab" type="button" aria-selected={tab === 'books'} onClick={() => setTab('books')}>
            الكتب
          </button>
          <button role="tab" type="button" aria-selected={tab === 'highlights'} onClick={() => setTab('highlights')}>
            التمييزات
          </button>
        </div>

        {tab === 'books' ? (
          <div role="tabpanel">
            {uploads.length > 0 && mine}
            <section aria-labelledby="free-h">
              <h2 className="shelf-title" id="free-h">كتب مجانية</h2>
              <p className="shelf-note">من كتب التراث العربي، متاحة للجميع.</p>
              <div className="shelf">
                {SEEDS.map((b) => (
                  <BookCard key={b.id} book={b} pos={positions[b.id]} />
                ))}
              </div>
            </section>
            {uploads.length === 0 && mine}
          </div>
        ) : (
          <div role="tabpanel">
            <Highlights books={all} />
          </div>
        )}

        <p className="foot">
          الكتب المجانية هنا مختارات منها إلى أن تُضاف نصوصها الكاملة. والكتب التي تضيفها تُقرأ في هذا المتصفح وتبقى على
          جهازك، ولا تُرفع إلى أي مكان.
        </p>
      </main>
      {importing && <ImportSheet onClose={() => setImporting(false)} />}
    </div>
  )
}

function Hero({ book, pos }: { book: BookMeta; pos?: Position }) {
  const [cloth, ink] = book.colors ?? coverColors(book.title)
  const dir = dirOf(book.lang)
  // a finished book offers to start again: its saved place is the end note, and its snippet the end note's text
  const done = !!pos && isFinished(pos.pct)
  const finishedLabel = book.excerpt ? 'انتهيت من المختارات' : 'انتهيت من قراءته'
  return (
    <section className="hero" style={{ '--cloth': cloth, '--letter': ink } as CSSProperties} aria-labelledby="hero-title">
      <div className="hero-in">
        <Cover book={book} />
        <div className="hero-text">
          <small>{done ? finishedLabel : pos ? 'تابع القراءة' : 'ابدأ من هنا'}</small>
          <h1 id="hero-title" dir={dir} lang={book.lang}>
            {book.title}
          </h1>
          <div className="hero-author">{book.author}</div>
          {pos?.snip && !done ? (
            <q dir={dir} lang={book.lang}>
              {pos.snip}…
            </q>
          ) : (
            book.blurb && <p className="hero-blurb">{book.blurb}</p>
          )}
          {pos && (
            <>
              <div className="meter">
                <span>
                  <i style={{ inlineSize: `${(pos.pct * 100).toFixed(1)}%` }} />
                </span>
                {percent(pos.pct)}
              </div>
              {!done && (
                <div className="hero-where">
                  {pos.chTitle} · {duration(pos.left)} حتى نهاية الفصل
                </div>
              )}
            </>
          )}
        </div>
        <div className="hero-act">
          <Link className="go" to={done ? `/read/${book.id}?ch=0&off=0` : `/read/${book.id}`}>
            {done ? 'اقرأه من جديد' : pos ? 'تابع القراءة' : 'ابدأ القراءة'}
          </Link>
        </div>
      </div>
    </section>
  )
}

function BookCard({ book, pos }: { book: BookMeta; pos?: Position }) {
  const state = !pos ? 'جديد' : isFinished(pos.pct) ? 'انتهيت' : percent(pos.pct)
  const [asking, setAsking] = useState(false)
  const removing = useRef(false)
  const ask = () => {
    // a message left from before would cover the sheet's buttons
    clearToast()
    setAsking(true)
  }
  const remove = async () => {
    if (removing.current) return
    removing.current = true
    setAsking(false)
    // kept until the message goes, so Undo can save the book again as it was
    const saved = await getUpload(book.id).catch(() => undefined)
    await removeUpload(book.id)
    dropFromCache(book.id)
    const restore = forgetBook(book.id)
    if (!saved) return toast('حُذف الكتاب من هذا الجهاز')
    toastUndo('حُذف الكتاب من هذا الجهاز', () => {
      void saveUpload(saved).then(restore, () => toast('تعذّرت إعادة الكتاب: مساحة التخزين في المتصفح ممتلئة أو محجوبة.', 4200))
    })
  }
  return (
    <div className="book">
      <Link className="book-link" to={`/read/${book.id}`} aria-label={`${book.title}، ${book.author}، ${state}`}>
        <Cover book={book} />
        <b dir="auto">{book.title}</b>
        <Ring pct={pos?.pct ?? 0} label={state} />
      </Link>
      {book.source === 'upload' && (
        <button type="button" className="remove" onClick={ask} aria-label="حذف" title="حذف">
          <Icon name="trash" size={18} />
        </button>
      )}
      {asking && <DeleteSheet title={book.title} onDelete={remove} onClose={() => setAsking(false)} />}
    </div>
  )
}

/** How much of a book is read, as a small circle: empty when new, a tick when finished. Its words are in the link's name */
function Ring({ pct, label }: { pct: number; label: string }) {
  const done = isFinished(pct)
  return (
    <span className={`ring${done ? ' done' : ''}`} title={label}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <circle cx="9" cy="9" r="7.5" />
        {done ? (
          <path d="M5.5 9.3l2.4 2.4 4.6-5" />
        ) : (
          pct > 0 && <circle className="read" cx="9" cy="9" r="7.5" pathLength="100" strokeDasharray={`${(pct * 100).toFixed(1)} 100`} />
        )}
      </svg>
    </span>
  )
}

function Highlights({ books }: { books: BookMeta[] }) {
  const highlights = useStore(highlightsStore)
  const navigate = useNavigate()
  const shown = highlights.filter((h) => books.some((b) => b.id === h.book)).sort((a, b) => b.at - a.at)
  if (!shown.length) return <p className="empty">لا تمييزات بعد. حدّد نصًّا أثناء القراءة، ثم اختر لونًا.</p>
  return (
    <div className="hl-list">
      {shown.map((h) => {
        const book = books.find((b) => b.id === h.book)!
        return (
          <article key={h.id} className="hl-card">
            <p dir={dirOf(book.lang)} lang={book.lang}>
              <mark className={h.c}>{h.text}</mark>
            </p>
            <div className="hl-src">
              <span dir="auto">
                {book.title} · {h.chTitle}
              </span>
              <button type="button" onClick={() => navigate(`/read/${book.id}?ch=${h.ch}&off=${h.s}`)}>
                افتح
              </button>
            </div>
          </article>
        )
      })}
    </div>
  )
}
