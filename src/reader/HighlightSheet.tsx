// Opens when a highlight on the page is tapped: change its colour or remove it.
import { Sheet } from '../components/Sheet'
import type { Dir, HighlightColor } from '../domain/types'
import { useStore } from '../state/persisted'
import { highlightsStore } from '../state/reading'
import { toastUndo } from '../state/toast'

const NAMES: Record<HighlightColor, string> = { y: 'أصفر', g: 'أخضر', b: 'أزرق', p: 'وردي' }

export function HighlightSheet({ id, dir, onDone }: { id: string; dir: Dir; onDone: () => void }) {
  const h = useStore(highlightsStore).find((x) => x.id === id)
  if (!h) return null
  const recolor = (c: HighlightColor) => {
    highlightsStore.update((list) => list.map((x) => (x.id === id ? { ...x, c } : x)))
    onDone()
  }
  const remove = () => {
    highlightsStore.update((list) => list.filter((x) => x.id !== id))
    onDone()
    toastUndo('أُزيل التمييز', () => highlightsStore.update((list) => (list.some((x) => x.id === h.id) ? list : [...list, h])))
  }
  return (
    <Sheet title="تمييز" onClose={onDone}>
      <p className="quote-block" dir={dir}>
        <mark className={h.c}>{h.text}</mark>
      </p>
      <div className="group" role="group" aria-label="اللون">
        <span className="group-label">اللون</span>
        <div className="options dots">
          {(Object.keys(NAMES) as HighlightColor[]).map((c) => (
            <button key={c} type="button" className={`dot ${c}`} aria-pressed={h.c === c} aria-label={NAMES[c]} onClick={() => recolor(c)} />
          ))}
        </div>
      </div>
      <button type="button" className="btn" onClick={remove}>
        إزالة التمييز
      </button>
    </Sheet>
  )
}
