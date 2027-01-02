// Opens when a highlight on the page is tapped: write a note on it, change its colour, share it as a picture or remove it.
import { useEffect, useRef } from 'react'
import { Passage, type DrawPassage } from '../components/Passage'
import { Sheet } from '../components/Sheet'
import type { Dir, HighlightColor } from '../domain/types'
import { useStore } from '../state/persisted'
import { highlightsStore } from '../state/reading'
import { toastUndo } from '../state/toast'

const NAMES: Record<HighlightColor, string> = { y: 'أصفر', g: 'أخضر', b: 'أزرق', p: 'وردي' }
const NOTE_MAX = 2000

export function HighlightSheet({
  id,
  dir,
  draw,
  writing,
  onShare,
  onDone,
}: {
  id: string
  dir: Dir
  /** In a PDF: draws the place, which is shown instead of its words */
  draw?: DrawPassage
  /** Opened to write a note: the keyboard goes there */
  writing?: boolean
  onShare: (text: string) => void
  onDone: () => void
}) {
  const h = useStore(highlightsStore).find((x) => x.id === id)
  const note = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (writing) note.current?.focus()
  }, [writing])
  if (!h) return null
  const change = (part: { c: HighlightColor } | { note: string | undefined }) =>
    highlightsStore.update((list) => list.map((x) => (x.id === id ? { ...x, ...part } : x)))
  const remove = () => {
    highlightsStore.update((list) => list.filter((x) => x.id !== id))
    onDone()
    toastUndo('أُزيل التمييز', () => highlightsStore.update((list) => (list.some((x) => x.id === h.id) ? list : [...list, h])))
  }
  return (
    <Sheet title="تمييز" onClose={onDone}>
      {h.boxes && draw ? (
        <p className="quote-block">
          <Passage h={h} draw={draw} />
        </p>
      ) : (
        <p className="quote-block" dir={dir}>
          <mark className={h.c}>{h.text}</mark>
        </p>
      )}
      <label className="note-field">
        <span className="group-label">ملاحظتك (تُحفظ وأنت تكتب)</span>
        <textarea
          ref={note}
          dir="auto"
          rows={3}
          maxLength={NOTE_MAX}
          value={h.note ?? ''}
          onChange={(e) => change({ note: e.target.value.trim() ? e.target.value : undefined })}
        />
      </label>
      <div className="group" role="group" aria-label="اللون">
        <span className="group-label">اللون</span>
        <div className="options dots">
          {(Object.keys(NAMES) as HighlightColor[]).map((c) => (
            <button
              key={c}
              type="button"
              className={`dot ${c}`}
              aria-pressed={h.c === c}
              aria-label={NAMES[c]}
              onClick={() => {
                change({ c })
                onDone()
              }}
            />
          ))}
        </div>
      </div>
      {/* some PDFs hide what their words are */}
      {h.text && (
        <button type="button" className="btn" onClick={() => onShare(h.text)}>
          شارك صورة
        </button>
      )}
      <button type="button" className="btn" onClick={remove}>
        إزالة التمييز
      </button>
    </Sheet>
  )
}
