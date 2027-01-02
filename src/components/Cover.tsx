// A book cover: the book's own picture, or a generated cloth cover with the title and author. The spine strip sits on
// the binding side: the right for an Arabic book, the left for a left-to-right one.
import type { CSSProperties } from 'react'
import { coverColors, coverTitleSize } from '../domain/cover'
import { dirOf } from '../domain/text'
import type { BookMeta } from '../domain/types'

export function Cover({ book }: { book: BookMeta }) {
  const dir = dirOf(book.lang)
  const [cloth, ink] = book.colors ?? coverColors(book.title)
  const style = { '--cloth': cloth, '--letter': ink } as CSSProperties
  return (
    <div className="cover" dir={dir} lang={book.lang} style={style} aria-hidden="true">
      {book.cover ? (
        <img src={book.source === 'seed' ? import.meta.env.BASE_URL + book.cover : book.cover} alt="" />
      ) : (
        <div className="cover-in">
          <div>
            <div className="cover-title" style={{ fontSize: `${coverTitleSize(book.title, dir).toFixed(2)}cqw` }}>
              {book.title}
            </div>
            <div className="cover-rule" />
          </div>
          <div className="cover-author">{book.author}</div>
        </div>
      )}
    </div>
  )
}
