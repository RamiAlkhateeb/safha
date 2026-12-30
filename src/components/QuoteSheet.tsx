// A quote as a picture: shows it, then hands it to the phone's share menu or saves it.
import { useEffect, useState } from 'react'
import type { BookMeta } from '../domain/types'
import { toast } from '../state/toast'
import { drawQuote } from './quoteImage'
import { Sheet } from './Sheet'

export function QuoteSheet({ text, book, onClose }: { text: string; book: BookMeta; onClose: () => void }) {
  const [light, setLight] = useState(false)
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let url = ''
    let alive = true
    drawQuote(text, book, light).then(
      (blob) => {
        if (!alive) return
        url = URL.createObjectURL(blob)
        setPicture({ file: new File([blob], 'safha-quote.png', { type: 'image/png' }), url })
      },
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [text, book, light])

  const shares = !!picture && !!navigator.canShare?.({ files: [picture.file] })
  const share = async () => {
    try {
      await navigator.share({ files: [picture!.file] })
    } catch (e) {
      // closing the share menu is not a failure
      if ((e as Error).name !== 'AbortError') toast('تعذّرت المشاركة. احفظ الصورة ثم شاركها.')
    }
  }

  return (
    <Sheet title="الاقتباس صورة" onClose={onClose}>
      <div className="quote-pic">{picture && <img src={picture.url} alt={`${text} — ${book.title}`} />}</div>
      {failed && (
        <p className="error" role="alert">
          تعذّر رسم الصورة.
        </p>
      )}
      <div className="quote-looks" role="group" aria-label="ألوان الصورة">
        <button type="button" aria-pressed={!light} onClick={() => setLight(false)}>
          لون الغلاف
        </button>
        <button type="button" aria-pressed={light} onClick={() => setLight(true)}>
          فاتح
        </button>
      </div>
      {shares && (
        <button type="button" className="btn" onClick={share}>
          شارك
        </button>
      )}
      {picture && (
        <a className="btn" href={picture.url} download={picture.file.name}>
          احفظ الصورة
        </a>
      )}
    </Sheet>
  )
}
