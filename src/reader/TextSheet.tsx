// "النص والصفحة": text size, book face and paper colour; then, under "المزيد", line spacing, margins, page turns or
// scrolling, justification. Every change applies at once and keeps the reader's place (ReaderPage relayouts around the
// first letter on screen). The sheet is short and leaves the page undimmed, so the change shows on the page above it.
import { useState, type ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { FACES, LINE_HEIGHTS, MARGINS, PAPERS, TEXT_SIZES, paperFor } from '../domain/reading'
import type { Dir, Settings } from '../domain/types'
import { useStore } from '../state/persisted'
import { settingsStore } from '../state/reading'
import { useMediaQuery } from '../state/useMediaQuery'

const set = (patch: Partial<Settings>) => settingsStore.update((s) => ({ ...s, ...patch }))

export function Options<T extends string | number | boolean>({
  label,
  value,
  options,
  onPick,
  className = '',
  quiet = false,
}: {
  label: string
  value: T
  options: { v: T; content: ReactNode; name: string }[]
  onPick: (v: T) => void
  className?: string
  /** No visible label: the options show what they are (the group is still named for screen readers) */
  quiet?: boolean
}) {
  return (
    <div className="group" role="group" aria-label={label}>
      {!quiet && <span className="group-label">{label}</span>}
      <div className={`options ${className}`}>
        {options.map((o) => (
          <button key={String(o.v)} type="button" aria-pressed={o.v === value} aria-label={o.name} data-v={String(o.v)} onClick={() => onPick(o.v)}>
            {o.content}
          </button>
        ))}
      </div>
    </div>
  )
}

const Lines = ({ gap }: { gap: number }) => (
  <span className="lines" style={{ gap }} aria-hidden="true">
    <i />
    <i />
    <i />
  </span>
)

export function TextSheet({ dir, onClose }: { dir: Dir; onClose: () => void }) {
  const s = useStore(settingsStore)
  const dark = useMediaQuery('(prefers-color-scheme: dark)')
  const paper = paperFor(s, dark)
  const [more, setMore] = useState(false)
  return (
    <Sheet title="النص والصفحة" onClose={onClose} clear more={{ shown: more, show: setMore }}>
      <div className="group" role="group" aria-label="حجم النص">
        <div className="sizer">
          <button type="button" aria-label="تصغير النص" disabled={s.size === 0} onClick={() => set({ size: s.size - 1 })} style={{ fontSize: 15 }}>
            أ
          </button>
          <div className="steps" aria-hidden="true">
            {TEXT_SIZES.map((_, i) => (
              <i key={i} className={i === s.size ? 'on' : ''} />
            ))}
          </div>
          <button type="button" aria-label="تكبير النص" disabled={s.size === TEXT_SIZES.length - 1} onClick={() => set({ size: s.size + 1 })} style={{ fontSize: 26 }}>
            أ
          </button>
        </div>
      </div>
      <Options
        label="الخط"
        quiet
        value={s.face}
        onPick={(face) => set({ face })}
        options={FACES.map((f, i) => ({
          v: i,
          name: f.name,
          content: (
            <>
              <span className="face" style={{ fontFamily: f.family }} lang={dir === 'rtl' ? 'ar' : 'en'}>
                {dir === 'rtl' ? 'أبجد' : 'Aa'}
              </span>
              <span className="option-name">{f.name}</span>
            </>
          ),
        }))}
      />
      <Options
        label="لون الورق"
        quiet
        className="papers"
        value={paper}
        onPick={(p) => set({ paper: p })}
        options={PAPERS.map((p) => ({ v: p.id, name: `ورق ${p.name}`, content: p.name }))}
      />
      <button type="button" className="more" aria-expanded={more} aria-controls="text-more" onClick={() => setMore(!more)}>
        <span>{more ? 'خيارات أقل' : 'المزيد'}</span>
        {!more && <small>التباعد · الهوامش · العرض · المحاذاة</small>}
        <Icon name="chevron" size={20} />
      </button>
      <div id="text-more" hidden={!more}>
        <Options
          label="تباعد الأسطر"
          value={s.lh}
          onPick={(lh) => set({ lh })}
          options={LINE_HEIGHTS.map((_, i) => ({ v: i, name: ['ضيّق', 'عادي', 'واسع'][i], content: <Lines gap={[2, 4, 6][i]} /> }))}
        />
        <Options
          label="الهوامش"
          value={s.margin}
          onPick={(margin) => set({ margin })}
          options={MARGINS.map((_, i) => ({ v: i, name: `هوامش ${['ضيقة', 'عادية', 'واسعة'][i]}`, content: ['ضيقة', 'عادية', 'واسعة'][i] }))}
        />
        <Options
          label="طريقة العرض"
          value={s.mode}
          onPick={(mode) => set({ mode })}
          options={[
            { v: 'pages' as const, name: 'تقليب الصفحات', content: 'تقليب الصفحات' },
            { v: 'scroll' as const, name: 'تمرير', content: 'تمرير' },
          ]}
        />
        <Options
          label="المحاذاة"
          value={s.justify}
          onPick={(justify) => set({ justify })}
          options={[
            { v: true, name: 'ضبط الطرفين', content: 'ضبط الطرفين' },
            { v: false, name: 'بلا ضبط', content: 'بلا ضبط' },
          ]}
        />
      </div>
    </Sheet>
  )
}
