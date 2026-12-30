// The library screen's "المكتبات" tab: the reader's own libraries, then the ready-made ones. Each opens on a page of its
// own (LibraryDetailPage).
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { READY_LIBRARIES } from '../books/libraries'
import { Cover } from '../components/Cover'
import { Icon } from '../components/Icon'
import { bookCount, type Library } from '../domain/libraries'
import type { BookMeta } from '../domain/types'
import { useStore } from '../state/persisted'
import { librariesStore } from '../state/reading'
import { LibrarySheet } from './LibrarySheet'

/** `books`: every book there is, on the home page or not */
export function Libraries({ books }: { books: BookMeta[] }) {
  const own = useStore(librariesStore)
  const navigate = useNavigate()
  const [making, setMaking] = useState(false)
  return (
    <>
      <section aria-labelledby="own-h">
        <h2 className="shelf-title" id="own-h">مكتباتك</h2>
        <p className="shelf-note">اجمع كتبك في مكتبات بأسماء تختارها. ويمكن أن يكون الكتاب في أكثر من مكتبة.</p>
        <div className="libs">
          {own.map((l) => (
            <LibraryCard key={l.id} library={l} books={books} />
          ))}
          <button type="button" className="lib-add" onClick={() => setMaking(true)}>
            <Icon name="plus" size={24} />
            أنشئ مكتبة
          </button>
        </div>
      </section>
      <section aria-labelledby="ready-h">
        <h2 className="shelf-title" id="ready-h">مكتبات جاهزة</h2>
        <p className="shelf-note">كتب مجانية مرتّبة حسب موضوعها.</p>
        <div className="libs">
          {READY_LIBRARIES.map((l) => (
            <LibraryCard key={l.id} library={l} books={books} />
          ))}
        </div>
      </section>
      {making && <LibrarySheet onClose={() => setMaking(false)} onSaved={(id) => navigate(`/libraries/${id}`)} />}
    </>
  )
}

function LibraryCard({ library, books }: { library: Library; books: BookMeta[] }) {
  const inside = library.books.flatMap((id) => books.find((b) => b.id === id) ?? [])
  return (
    <Link className="lib" to={`/libraries/${library.id}`}>
      <span className="lib-covers" aria-hidden="true">
        {inside.slice(0, 3).map((b) => (
          <Cover key={b.id} book={b} />
        ))}
      </span>
      <span className="lib-text">
        <b dir="auto">{library.name}</b>
        <small>{bookCount(inside.length)}</small>
      </span>
    </Link>
  )
}
