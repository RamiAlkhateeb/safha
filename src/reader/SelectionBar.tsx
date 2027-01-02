// The bar over selected words, in a book and in a PDF: highlight them in a colour, write a note, share or copy them.
import { Icon } from '../components/Icon'
import type { HighlightColor } from '../domain/types'
import { toast } from '../state/toast'

const COLORS: { c: HighlightColor; label: string }[] = [
  { c: 'y', label: 'تمييز بالأصفر' },
  { c: 'g', label: 'تمييز بالأخضر' },
  { c: 'b', label: 'تمييز بالأزرق' },
  { c: 'p', label: 'تمييز بالوردي' },
]

export async function copyQuote(text: string, title: string) {
  try {
    await navigator.clipboard.writeText(`«${text}» — ${title}`)
    toast('نُسخ النص مع اسم الكتاب')
  } catch {
    toast('النسخ غير مسموح هنا')
  }
}

/** Without `onShare` and `onCopy`, when the words themselves are not to be relied on */
export function SelectionBar({ onColor, onNote, onShare, onCopy }: { onColor: (c: HighlightColor) => void; onNote: () => void; onShare?: () => void; onCopy?: () => void }) {
  return (
    <div className="selbar" role="toolbar" aria-label="النص المحدّد" onPointerDown={(ev) => ev.preventDefault()}>
      {COLORS.map(({ c, label }) => (
        <button key={c} type="button" className={`dot ${c}`} aria-label={label} onClick={() => onColor(c)} />
      ))}
      <span className="grow" />
      <button type="button" className="sel-btn" onClick={onNote} aria-label="اكتب ملاحظة" title="اكتب ملاحظة">
        <Icon name="note" size={20} />
      </button>
      {onShare && (
        <button type="button" className="sel-btn" onClick={onShare} aria-label="شارك صورة" title="شارك صورة">
          <Icon name="picture" size={20} />
        </button>
      )}
      {onCopy && (
        <button type="button" className="sel-btn" onClick={onCopy} aria-label="نسخ" title="نسخ">
          <Icon name="copy" size={20} />
        </button>
      )}
    </div>
  )
}
