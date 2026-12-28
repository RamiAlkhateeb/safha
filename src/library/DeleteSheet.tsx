// Asks before a book is deleted: it goes only when "احذف الكتاب" is tapped. The sheet says how it can be put back: an
// added book waits in the deleted books for a while (RecentlyDeletedSheet), a free one can be put back at any time.
import { useEffect, useState } from 'react'
import { Sheet } from '../components/Sheet'
import { KEEP_DAYS, TOO_SOON, days } from '../domain/deleted'
import type { BookMeta } from '../domain/types'

export function DeleteSheet({ book, onDelete, onClose }: { book: BookMeta; onDelete: () => void; onClose: () => void }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), TOO_SOON)
    return () => clearTimeout(timer)
  }, [])
  return (
    <Sheet
      title={
        <>
          حذف «<bdi>{book.title}</bdi>»؟
        </>
      }
      onClose={onClose}
    >
      <p className="ask">
        {book.source === 'seed' ? (
          'سيختفي الكتاب من مكتبتك. ويمكنك إعادته متى شئت من «أعد الكتب المجانية المحذوفة»، ومعه موضع قراءتك وتمييزاتك وعلاماتك فيه.'
        ) : (
          <>
            سيبقى الكتاب في «المحذوفة مؤخرًا» {days(KEEP_DAYS)}، ومعه موضع قراءتك وتمييزاتك وعلاماتك فيه، ثم يُمحى من هذا الجهاز.
          </>
        )}
      </p>
      <button type="button" className="btn danger" onClick={onDelete} disabled={!ready}>
        احذف الكتاب
      </button>
      <button type="button" className="btn" onClick={onClose}>
        إلغاء
      </button>
    </Sheet>
  )
}
