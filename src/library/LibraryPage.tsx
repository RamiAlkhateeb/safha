// The library (/): the book you're reading on a band in its cover's colour, then your added books, the samples of books
// that are sold and the free books; a tab with the libraries (Libraries), and one with every highlight. Any book can be
// deleted, after a question (DeleteSheet): an added one goes to the deleted books (RecentlyDeletedSheet) until it is
// erased; a free one only leaves the shelf and can be put back.
import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { SEEDS } from '../books/catalog'
import { BuyLink } from '../components/BuyLink'
import { DownloadLink } from '../components/DownloadLink'
import { Cover } from '../components/Cover'
import { Feedback } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { Logo } from '../components/Logo'
import { Passage } from '../components/Passage'
import { QuoteSheet } from '../components/QuoteSheet'
import { coverColors } from '../domain/cover'
import { duration, num, pageOf, percent } from '../domain/format'
import { LOST, isLost } from '../domain/places'
import { isFinished } from '../domain/reading'
import { dirOf } from '../domain/text'
import type { BookMeta, Dir, Position } from '../domain/types'
import { useAuth } from '../state/auth'
import { dropFromCache } from '../state/books'
import { deleteUpload, restoreUpload, retryUploads, useUploads } from '../state/library'
import { Passages } from '../state/passages'
import { useStore } from '../state/persisted'
import { accountsEnabled } from '../state/supabase'
import { offerUpdate, useUpdateReady } from '../state/pwa'
import { bookmarksStore, hideSeed, highlightsStore, positionsStore, prefsStore, showSeeds } from '../state/reading'
import { clearToast, toast, toastUndo } from '../state/toast'
import { DeleteSheet } from './DeleteSheet'
import { Goal } from './Goal'
import { ImportSheet } from './ImportSheet'
import { InstallHint } from './InstallHint'
import { Libraries } from './Libraries'
import { RecentlyDeletedSheet } from './RecentlyDeletedSheet'

const TABS = { books: 'الكتب', libraries: 'المكتبات', highlights: 'التمييزات' }
type Tab = keyof typeof TABS

export default function LibraryPage() {
  const { status, books: uploads, deleted } = useUploads()
  const positions = useStore(positionsStore)
  const prefs = useStore(prefsStore)
  const highlights = useStore(highlightsStore)
  const bookmarks = useStore(bookmarksStore)
  // the tab is in the address, so coming back from a library or a book finds it open
  const [params, setParams] = useSearchParams()
  const view = params.get('view')
  const tab: Tab = view === 'libraries' || view === 'highlights' ? view : 'books'
  const setTab = (t: Tab) => setParams(t === 'books' ? {} : { view: t }, { replace: true, preventScrollReset: true })
  const [importing, setImporting] = useState(false)
  const [showDeleted, setShowDeleted] = useState(false)
  const closeDeleted = useCallback(() => setShowDeleted(false), [])
  const signedIn = useAuth().user != null
  const seeds = SEEDS.filter((b) => !prefs.hidden.includes(b.id))
  const samples = seeds.filter((b) => b.sample)
  const classics = seeds.filter((b) => !b.sample)
  const all = [...uploads, ...seeds]
  // none when every book was deleted
  const current: BookMeta | undefined = all.find((b) => b.id === prefs.last) ?? seeds[0] ?? uploads[0]
  const kept = uploads.length > 0 || highlights.length > 0 || bookmarks.length > 0 || Object.keys(positions).length > 0

  // a new version of the app is offered here, never over a page being read
  const updateReady = useUpdateReady()
  useEffect(() => {
    if (updateReady) offerUpdate()
  }, [updateReady])

  const retry = async () => {
    if (!(await retryUploads())) toast('ما زال الوصول إليها متعذّرًا. أغلق التطبيق ثم افتحه من جديد.', 4200)
  }

  const mine = (
    <section aria-labelledby="mine-h">
      <h2 className="shelf-title" id="mine-h">أضفتها أنت</h2>
      {status === 'failed' ? (
        <div className="shelf-error" role="alert">
          <p>تعذّر الوصول إلى الكتب التي أضفتها في هذا المتصفح.</p>
          <button type="button" className="link-btn" onClick={retry}>
            حاول مرة أخرى
          </button>
        </div>
      ) : (
        <p className="shelf-note">
          {uploads.length ? 'ملفات EPUB وPDF وMarkdown محفوظة على هذا الجهاز.' : 'افتح ملف EPUB أو PDF أو Markdown واقرأه هنا كتابًا.'}
        </p>
      )}
      <div className="shelf">
        {uploads.map((b) => (
          <BookCard key={b.id} book={b} pos={positions[b.id]} />
        ))}
        <button type="button" className="add-tile" onClick={() => setImporting(true)}>
          <Icon name="plus" size={30} />
          أضف ملف EPUB أو PDF أو Markdown
        </button>
      </div>
      {deleted.length > 0 && (
        <button type="button" className="link-btn" onClick={() => setShowDeleted(true)}>
          المحذوفة مؤخرًا
        </button>
      )}
    </section>
  )

  // the added books come first, unless there are none
  const mineFirst = uploads.length > 0 || status === 'failed'
  // The added books are read in a few milliseconds. Until then nothing is shown in their place: the band would hold
  // another book, and the shelves would move
  const ready = status !== 'loading'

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
        {accountsEnabled && (
          <Link className={`icon-btn who${signedIn ? ' in' : ''}`} to={signedIn ? '/account' : '/login'} aria-label={signedIn ? 'الحساب' : 'تسجيل الدخول'}>
            <Icon name="user" />
          </Link>
        )}
      </header>

      {ready && current && <Hero book={current} pos={positions[current.id]} />}

      <main className="wrap" hidden={!ready}>
        <InstallHint kept={kept} />
        {/* once something was read: a first visit is for the books */}
        {kept && <Goal />}
        <div className="tabs" role="tablist" aria-label="عرض المكتبة">
          {(Object.keys(TABS) as Tab[]).map((t) => (
            <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>
              {TABS[t]}
            </button>
          ))}
        </div>

        {tab === 'books' ? (
          <div role="tabpanel">
            {mineFirst && mine}
            {samples.length > 0 && (
              <section aria-labelledby="samples-h">
                <h2 className="shelf-title" id="samples-h">ابدأ مجانًا</h2>
                <p className="shelf-note">الفصول الأولى من كتبنا، والكتاب الكامل في المتجر.</p>
                <div className="shelf">
                  {samples.map((b) => (
                    <BookCard key={b.id} book={b} pos={positions[b.id]} />
                  ))}
                </div>
              </section>
            )}
            <section aria-labelledby="free-h">
              <h2 className="shelf-title" id="free-h">كتب مجانية</h2>
              <p className="shelf-note">
                {classics.length ? 'كتب مبسّطة في المال والمحاسبة، ومن كتب التراث العربي.' : 'حذفتها كلها من مكتبتك، ويمكنك إعادتها متى شئت.'}
              </p>
              <div className="shelf">
                {classics.map((b) => (
                  <BookCard key={b.id} book={b} pos={positions[b.id]} />
                ))}
              </div>
              {seeds.length < SEEDS.length && (
                <button type="button" className="link-btn" onClick={() => showSeeds()}>
                  أعد الكتب المجانية المحذوفة
                </button>
              )}
            </section>
            {!mineFirst && mine}
          </div>
        ) : tab === 'libraries' ? (
          <div role="tabpanel">
            <Libraries books={[...uploads, ...SEEDS]} />
          </div>
        ) : (
          <div role="tabpanel">
            <Highlights books={all} />
          </div>
        )}

        <Feedback />

        <p className="foot">
          كتب التراث هنا مختارات منها إلى أن تُضاف نصوصها الكاملة. والكتب التي تضيفها تُقرأ في هذا المتصفح وتبقى على
          جهازك، ولا تُرفع إلى أي مكان.
        </p>
      </main>
      {importing && <ImportSheet onClose={() => setImporting(false)} />}
      {showDeleted && <RecentlyDeletedSheet books={deleted} onClose={closeDeleted} />}
    </div>
  )
}

function Hero({ book, pos }: { book: BookMeta; pos?: Position }) {
  const [cloth, ink] = book.colors ?? coverColors(book.title)
  const dir = dirOf(book.lang)
  // a finished book offers to start again: its saved place is the end note, and its snippet the end note's text
  const done = !!pos && isFinished(pos.pct)
  const finishedLabel = book.sample ? 'انتهيت من الجزء المجاني' : book.excerpt ? 'انتهيت من المختارات' : 'انتهيت من قراءته'
  const startLabel = book.sample ? `${book.sample.free} مجانًا` : 'ابدأ من هنا'
  const read = (className: string) => (
    <Link className={className} to={done ? `/read/${book.id}?ch=0&off=0` : `/read/${book.id}`}>
      {done ? 'اقرأه من جديد' : pos ? 'تابع القراءة' : 'ابدأ القراءة'}
    </Link>
  )
  return (
    <section className="hero" style={{ '--cloth': cloth, '--letter': ink } as CSSProperties} aria-labelledby="hero-title">
      <div className="hero-in">
        <Cover book={book} />
        <div className="hero-text">
          <small>{done ? finishedLabel : pos ? 'تابع القراءة' : startLabel}</small>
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
                  {book.pages ? pageOf(pos.ch + 1, book.pages) : `${pos.chTitle} · ${duration(pos.left)} حتى نهاية الفصل`}
                </div>
              )}
            </>
          )}
        </div>
        <div className="hero-act">
          {/* a sample read to its end leads to the full book; until then reading comes first */}
          {book.sample && done && <BuyLink sample={book.sample} className="go" />}
          {read(book.sample && done ? 'hero-link' : 'go')}
          {book.sample && !done && <BuyLink sample={book.sample} className="hero-link" />}
          {book.download && <DownloadLink book={book} className="hero-link" />}
        </div>
      </div>
    </section>
  )
}

function BookCard({ book, pos }: { book: BookMeta; pos?: Position }) {
  const state = !pos ? 'جديد' : isFinished(pos.pct) ? 'انتهيت' : percent(pos.pct)
  const [asking, setAsking] = useState(false)
  const ask = () => {
    // a message left from before would cover the sheet's buttons
    clearToast()
    setAsking(true)
  }
  const remove = async () => {
    setAsking(false)
    // a free book is only hidden, with its place and marks, and can always be put back
    if (book.source === 'seed') return toastUndo('حُذف الكتاب من مكتبتك', hideSeed(book.id))
    try {
      await deleteUpload(book.id)
    } catch {
      return toast('تعذّر حذف الكتاب. حاول مرة أخرى.')
    }
    dropFromCache(book.id)
    toastUndo('حُذف الكتاب من مكتبتك', () => {
      void restoreUpload(book.id).catch(() => toast('تعذّرت إعادة الكتاب. حاول مرة أخرى.'))
    })
  }
  return (
    <div className="book">
      <Link className="book-link" to={`/read/${book.id}`} aria-label={`${book.title}، ${book.author}، ${state}`}>
        <Cover book={book} />
        <Ring pct={pos?.pct ?? 0} label={state} dir={dirOf(book.lang)} />
        <b dir="auto">{book.title}</b>
      </Link>
      <button type="button" className="remove" onClick={ask} aria-label={`حذف «${book.title}»`} title="حذف الكتاب">
        <Icon name="trash" size={18} />
      </button>
      {asking && <DeleteSheet book={book} onDelete={remove} onClose={() => setAsking(false)} />}
    </div>
  )
}

/**
 * How much of a book is read, as a small circle on the corner of its cover: empty when new, a tick when finished. Its
 * words are in the link's name. The book's direction puts it on the corner away from the spine
 */
function Ring({ pct, label, dir }: { pct: number; label: string; dir: Dir }) {
  const done = isFinished(pct)
  return (
    <span className={`ring${done ? ' done' : ''}`} title={label} dir={dir}>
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
  const [quote, setQuote] = useState<{ text: string; book: BookMeta } | null>(null)
  // the PDFs these are in are open only while the list is shown
  const [passages, setPassages] = useState<Passages | null>(null)
  useEffect(() => {
    const open = new Passages()
    setPassages(open)
    return () => open.close()
  }, [])
  const shown = highlights.filter((h) => books.some((b) => b.id === h.book)).sort((a, b) => b.at - a.at)
  if (!shown.length) return <p className="empty">لا تمييزات بعد. حدّد نصًّا أثناء القراءة، ثم اختر لونًا.</p>
  return (
    <div className="hl-list">
      {shown.map((h) => {
        const book = books.find((b) => b.id === h.book)!
        return (
          <article key={h.id} className="hl-card">
            {h.boxes ? (
              <p>{passages && <Passage h={h} draw={passages.draw} />}</p>
            ) : (
              <p dir={dirOf(book.lang)} lang={book.lang}>
                <mark className={h.c}>{h.text}</mark>
              </p>
            )}
            {h.note && (
              <p className="hl-note" dir="auto">
                {h.note}
              </p>
            )}
            {isLost(h) && <p className="hl-lost">{LOST}</p>}
            <div className="hl-src">
              <span dir="auto">
                {book.title} · {h.boxes ? `صفحة ${num(h.ch + 1)}` : h.chTitle}
              </span>
              {h.text && (
                <button
                  type="button"
                  onClick={() => {
                    clearToast()
                    setQuote({ text: h.text, book })
                  }}
                >
                  شارك صورة
                </button>
              )}
              <button type="button" onClick={() => navigate(`/read/${book.id}?h=${h.id}`)}>
                افتح
              </button>
            </div>
          </article>
        )
      })}
      {quote && <QuoteSheet {...quote} onClose={() => setQuote(null)} />}
    </div>
  )
}
