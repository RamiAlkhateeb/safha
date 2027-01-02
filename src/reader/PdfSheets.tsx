// The PDF reader's sheets: its contents, bookmarks and highlights, with a box to go to a page, and how its pages look and turn.
import { useState, type FormEvent } from 'react'
import { Passage, type DrawPassage } from '../components/Passage'
import { Sheet } from '../components/Sheet'
import { num } from '../domain/format'
import { entryAt, typedPage } from '../domain/pdf'
import { PAPERS, paperFor } from '../domain/reading'
import { dirOf } from '../domain/text'
import type { Book, Dir } from '../domain/types'
import { useStore } from '../state/persisted'
import { bookmarksStore, highlightsStore, settingsStore } from '../state/reading'
import { useMediaQuery } from '../state/useMediaQuery'
import { Options } from './TextSheet'

const TABS = { toc: 'المحتويات', bookmarks: 'العلامات', highlights: 'التمييزات' }

export function PdfContentsSheet({ book, page, draw, onGo, onClose }: { book: Book; page: number; draw: DrawPassage; onGo: (page: number) => void; onClose: () => void }) {
  const toc = book.toc ?? []
  const pages = book.pages ?? 1
  const [tab, setTab] = useState<keyof typeof TABS>('toc')
  const [wrong, setWrong] = useState(false)
  const bookmarks = useStore(bookmarksStore).filter((m) => m.book === book.id).sort((a, b) => a.ch - b.ch)
  const highlights = useStore(highlightsStore).filter((h) => h.book === book.id && h.boxes).sort((a, b) => a.ch - b.ch || a.s - b.s)
  const dir = dirOf(book.lang)
  const here = entryAt(toc, page)
  const go = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const to = typedPage(String(new FormData(e.currentTarget).get('page')), pages)
    if (to == null) setWrong(true)
    else onGo(to)
  }
  return (
    <Sheet title={book.title} onClose={onClose}>
      <form className="go-page" onSubmit={go} noValidate>
        <label htmlFor="go-page">اذهب إلى صفحة</label>
        <input id="go-page" name="page" inputMode="numeric" autoComplete="off" placeholder={num(page + 1)} aria-invalid={wrong} aria-describedby={wrong ? 'go-page-wrong' : undefined} onChange={() => setWrong(false)} />
        <button type="submit" className="text-btn">
          اذهب
        </button>
      </form>
      {wrong && (
        <p className="error" id="go-page-wrong" role="alert">
          اكتب رقمًا من {num(1)} إلى {num(pages)}.
        </p>
      )}
      <div className="seg-tabs" role="tablist" aria-label="أقسام">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
            {TABS[t]}
          </button>
        ))}
      </div>
      <ul className="toc" role="tabpanel">
        {tab === 'toc' &&
          (toc.length ? (
            toc.map((e, i) => (
              <li key={i}>
                <button type="button" aria-current={e === here} onClick={() => onGo(e.page)} style={{ paddingInlineStart: e.level * 18 }}>
                  <span className="toc-text" dir={dir}>
                    {e.title}
                  </span>
                  <span className="toc-meta">{num(e.page + 1)}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="toc-empty">لا فهرس داخل هذا الملف. اكتب رقم الصفحة أعلاه لتذهب إليها.</li>
          ))}
        {tab === 'bookmarks' &&
          (bookmarks.length ? (
            bookmarks.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => onGo(m.ch)}>
                  <span className="toc-text">{m.text}</span>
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
                <button type="button" onClick={() => onGo(h.ch)}>
                  <span className="toc-text">
                    <Passage h={h} draw={draw} />
                    {h.note && (
                      <span className="toc-note" dir="auto">
                        {h.note}
                      </span>
                    )}
                  </span>
                  <span className="toc-meta">صفحة {num(h.ch + 1)}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="toc-empty">لا تمييزات في هذا الكتاب بعد. اضغط ضغطة طويلة على كلمة في الصفحة، ثم اختر لونًا.</li>
          ))}
      </ul>
    </Sheet>
  )
}

export function PdfViewSheet({ dir, onDir, onClose }: { dir: Dir; onDir: (dir: Dir) => void; onClose: () => void }) {
  const paper = paperFor(useStore(settingsStore), useMediaQuery('(prefers-color-scheme: dark)'))
  return (
    <Sheet title="عرض الصفحات" onClose={onClose} clear>
      <Options
        label="لون الورق"
        quiet
        className="papers"
        value={paper}
        onPick={(p) => settingsStore.update((s) => ({ ...s, paper: p }))}
        options={PAPERS.map((p) => ({ v: p.id, name: `ورق ${p.name}`, content: p.name }))}
      />
      <Options
        label="اتجاه الكتاب"
        value={dir}
        onPick={onDir}
        options={[
          { v: 'rtl' as const, name: 'من اليمين إلى اليسار', content: 'عربي: من اليمين' },
          { v: 'ltr' as const, name: 'من اليسار إلى اليمين', content: 'أجنبي: من اليسار' },
        ]}
      />
    </Sheet>
  )
}
