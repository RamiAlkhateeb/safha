// Contents, bookmarks and highlights of the open book, one tab each.
import { BuyLink } from '../components/BuyLink'
import { DownloadLink } from '../components/DownloadLink'
import { Sheet } from '../components/Sheet'
import { duration } from '../domain/format'
import { WPM } from '../domain/reading'
import { isLost } from '../domain/places'
import { dirOf } from '../domain/text'
import type { Book } from '../domain/types'
import { useStore } from '../state/persisted'
import { bookmarksStore, highlightsStore } from '../state/reading'

export type ContentsTab = 'toc' | 'bookmarks' | 'highlights'

const TABS: { id: ContentsTab; name: string }[] = [
  { id: 'toc', name: 'المحتويات' },
  { id: 'bookmarks', name: 'العلامات' },
  { id: 'highlights', name: 'التمييزات' },
]

export function ContentsSheet({
  book,
  ch,
  tab,
  onTab,
  onGo,
  onClose,
}: {
  book: Book
  ch: number
  tab: ContentsTab
  onTab: (t: ContentsTab) => void
  onGo: (ch: number, off: number) => void
  onClose: () => void
}) {
  const bookmarks = useStore(bookmarksStore).filter((m) => m.book === book.id).sort((a, b) => a.ch - b.ch || a.off - b.off)
  const highlights = useStore(highlightsStore).filter((h) => h.book === book.id).sort((a, b) => a.ch - b.ch || a.s - b.s)
  const dir = dirOf(book.lang)

  return (
    <Sheet title={book.title} onClose={onClose}>
      <div className="seg-tabs" role="tablist" aria-label="أقسام">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={t.id === tab} onClick={() => onTab(t.id)}>
            {t.name}
          </button>
        ))}
      </div>
      <ul className="toc" role="tabpanel">
        {tab === 'toc' &&
          book.chapters.map((c, i) => (
            <li key={i}>
              <button type="button" aria-current={i === ch} onClick={() => onGo(i, 0)}>
                <span className="toc-text" dir={dir}>
                  {c.title}
                </span>
                <span className="toc-meta">{duration(c.words / WPM[dir])}</span>
              </button>
            </li>
          ))}
        {tab === 'toc' &&
          book.sample?.rest.map((title) => (
            <li key={title} className="toc-rest">
              <span className="toc-text" dir={dir}>
                {title}
              </span>
              <span className="toc-meta">في الكتاب الكامل</span>
            </li>
          ))}
        {tab === 'bookmarks' &&
          (bookmarks.length ? (
            bookmarks.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => onGo(m.ch, m.off)}>
                  <span className="toc-text quote" dir={dir}>
                    {m.text}
                  </span>
                  <span className="toc-meta">{m.chTitle}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="toc-empty">لا علامات في هذا الكتاب بعد. اضغط زر العلامة في الشريط العلوي لتحفظ صفحة.</li>
          ))}
        {tab === 'highlights' &&
          (highlights.length ? (
            highlights.map((h) => (
              <li key={h.id}>
                <button type="button" onClick={() => onGo(h.ch, h.s)}>
                  <span className="toc-text quote" dir={dir}>
                    <mark className={h.c}>{h.text}</mark>
                    {h.note && <span className="toc-note" dir="auto">{h.note}</span>}
                  </span>
                  <span className="toc-meta">{isLost(h) ? 'لم تعد في الكتاب' : h.chTitle}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="toc-empty">لا تمييزات في هذا الكتاب بعد. حدّد نصًّا ثم اختر لونًا.</li>
          ))}
      </ul>
      {tab === 'toc' && book.sample && <BuyLink sample={book.sample} className="go solid" />}
      {tab === 'toc' && book.download && <DownloadLink book={book} className="go solid" />}
    </Sheet>
  )
}
