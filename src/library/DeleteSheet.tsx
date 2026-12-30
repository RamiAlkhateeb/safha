// Asks before a book is deleted. The sheet says how it can be put back: an added book waits in the deleted books for a
// while (RecentlyDeletedSheet), a free one can be put back at any time.
import { KEEP_DAYS, days } from '../domain/deleted'
import type { BookMeta } from '../domain/types'
import { ConfirmSheet } from './ConfirmSheet'

export function DeleteSheet({ book, onDelete, onClose }: { book: BookMeta; onDelete: () => void; onClose: () => void }) {
  return (
    <ConfirmSheet
      title={
        <>
          حذف «<bdi>{book.title}</bdi>»؟
        </>
      }
      action="احذف الكتاب"
      onConfirm={onDelete}
      onClose={onClose}
    >
      {book.source === 'seed' ? (
        'سيختفي الكتاب من مكتبتك. ويمكنك إعادته متى شئت من «أعد الكتب المجانية المحذوفة»، ومعه موضع قراءتك وتمييزاتك وعلاماتك فيه.'
      ) : (
        <>
          سيبقى الكتاب في «المحذوفة مؤخرًا» {days(KEEP_DAYS)}، ومعه موضع قراءتك وتمييزاتك وعلاماتك فيه، ثم يُمحى من هذا الجهاز.
        </>
      )}
    </ConfirmSheet>
  )
}
