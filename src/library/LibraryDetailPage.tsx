// One library (/libraries/:libraryId): its books, to read or to add to the home page. The reader's own can be changed and
// deleted; deleting one leaves its books where they are.
import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { SEEDS } from '../books/catalog'
import { READY_LIBRARIES } from '../books/libraries'
import { Cover } from '../components/Cover'
import { Icon } from '../components/Icon'
import { percent } from '../domain/format'
import { bookCount } from '../domain/libraries'
import { isFinished } from '../domain/reading'
import type { BookMeta } from '../domain/types'
import { retryUploads, useUploads } from '../state/library'
import { useStore } from '../state/persisted'
import { addToHome, librariesStore, positionsStore, prefsStore } from '../state/reading'
import { clearToast, toast, toastUndo } from '../state/toast'
import { ConfirmSheet } from './ConfirmSheet'
import { LibrarySheet } from './LibrarySheet'

export default function LibraryDetailPage() {
  const { libraryId = '' } = useParams()
  const { key: visit } = useLocation()
  const navigate = useNavigate()
  const { status, books: uploads } = useUploads()
  const own = useStore(librariesStore).find((l) => l.id === libraryId)
  const positions = useStore(positionsStore)
  const { home } = useStore(prefsStore)
  const [sheet, setSheet] = useState<'edit' | 'delete' | null>(null)
  /** Deleted here, and on the way back to the list */
  const [gone, setGone] = useState(false)
  const library = own ?? READY_LIBRARIES.find((l) => l.id === libraryId)

  useEffect(() => {
    // not returned: newer browsers give a promise, and React would take it for a clean-up function
    void scrollTo(0, 0)
  }, [libraryId])

  // as when leaving a book: back in the history to the list, or the list in place of a page opened from its address
  const leave = useCallback(() => {
    if (visit === 'default') void navigate('/?view=libraries', { replace: true })
    else void navigate(-1)
  }, [visit, navigate])

  const open = (which: 'edit' | 'delete') => {
    // a message left from before would cover the sheet's buttons
    clearToast()
    setSheet(which)
  }

  const remove = () => {
    if (!own) return
    const at = librariesStore.get().findIndex((l) => l.id === own.id)
    setGone(true)
    leave()
    librariesStore.update((list) => list.filter((l) => l.id !== own.id))
    toastUndo('حُذفت المكتبة، وبقيت كتبها', () =>
      librariesStore.update((list) => (list.some((l) => l.id === own.id) ? list : [...list.slice(0, at), own, ...list.slice(at)])),
    )
  }

  if (gone) return null
  if (!library) {
    return (
      <div className="missing">
        <h1>لم نجد هذه المكتبة</h1>
        <p>ربما حُذفت من هذا الجهاز.</p>
        <Link className="go solid" to="/?view=libraries" replace>
          إلى المكتبات
        </Link>
      </div>
    )
  }

  const all = [...uploads, ...SEEDS]
  const books = library.books.flatMap((id) => all.find((b) => b.id === id) ?? [])
  // an added book is always on the home page
  const isAway = (b: BookMeta) => b.source === 'seed' && !home.includes(b.id)
  const away = books.filter(isAway).map((b) => b.id)
  const add = (ids: string[]) => {
    addToHome(ids)
    toast(ids.length === 1 ? 'أُضيف الكتاب إلى الرئيسية' : 'أُضيفت الكتب إلى الرئيسية')
  }

  return (
    <div className="library">
      <header className="topbar lib-top">
        <button type="button" className="icon-btn" onClick={leave} aria-label="رجوع إلى المكتبات">
          <Icon name="back" />
        </button>
      </header>
      <main className="wrap" hidden={status === 'loading'}>
        <h1 className="lib-name" dir="auto">
          {library.name}
        </h1>
        <p className="shelf-note">
          {library.note && `${library.note} `}
          {bookCount(books.length)}
          {books.length > 0 && '.'}
        </p>
        <div className="lib-act">
          {away.length > 1 && (
            <button type="button" className="link-btn" onClick={() => add(away)}>
              أضفها كلها إلى الرئيسية
            </button>
          )}
          {own && (
            <>
              <button type="button" className="link-btn" onClick={() => open('edit')}>
                {books.length ? 'عدّل الاسم والكتب' : 'أضف كتبًا'}
              </button>
              <button type="button" className="link-btn danger" onClick={() => open('delete')}>
                احذف المكتبة
              </button>
            </>
          )}
        </div>
        {status === 'failed' && own && (
          <div className="shelf-error" role="alert">
            <p>تعذّر الوصول إلى الكتب التي أضفتها في هذا المتصفح.</p>
            <button type="button" className="link-btn" onClick={() => void retryUploads()}>
              حاول مرة أخرى
            </button>
          </div>
        )}
        <ul className="lib-books">
          {books.map((b) => {
            const pos = positions[b.id]
            const state = !pos ? 'جديد' : isFinished(pos.pct) ? 'انتهيت' : percent(pos.pct)
            return (
              <li key={b.id}>
                <Link to={`/read/${b.id}`} aria-label={`${b.title}، ${b.author}، ${state}`}>
                  <Cover book={b} />
                  <span>
                    <b dir="auto">{b.title}</b>
                    <small dir="auto">{b.author}</small>
                    <small>{state}</small>
                  </span>
                </Link>
                {isAway(b) ? (
                  <button type="button" className="lib-home" aria-label={`أضف «${b.title}» إلى الرئيسية`} onClick={() => add([b.id])}>
                    <Icon name="plus" size={16} />
                    إلى الرئيسية
                  </button>
                ) : (
                  <span className="lib-home on">
                    <Icon name="check" size={16} />
                    في الرئيسية
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </main>
      {sheet === 'edit' && own && <LibrarySheet library={own} onClose={() => setSheet(null)} />}
      {sheet === 'delete' && own && (
        <ConfirmSheet
          title={
            <>
              حذف مكتبة «<bdi>{own.name}</bdi>»؟
            </>
          }
          action="احذف المكتبة"
          onConfirm={remove}
          onClose={() => setSheet(null)}
        >
          تُحذف المكتبة وحدها. أما كتبها فتبقى في مكانها، ومعها موضع قراءتك وتمييزاتك.
        </ConfirmSheet>
      )}
    </div>
  )
}
