// Asks before a book is taken away. The sheet says how it can be put back: an added book waits in the deleted books for a
// while (RecentlyDeletedSheet); a free one only leaves the home page, and stays in its libraries.
import { KEEP_DAYS, days } from '../domain/deleted'
import type { BookMeta } from '../domain/types'
import { ConfirmSheet } from './ConfirmSheet'

export function DeleteSheet({ book, onDelete, onClose }: { book: BookMeta; onDelete: () => void; onClose: () => void }) {
  const free = book.source === 'seed'
  return (
    <ConfirmSheet
      title={
        <>
          {free ? 'إزالة' : 'حذف'} «<bdi>{book.title}</bdi>»{free && ' من الرئيسية'}؟
        </>
      }
      action={free ? 'أزل الكتاب' : 'احذف الكتاب'}
      onConfirm={onDelete}
      onClose={onClose}
    >
      {free ? (
        'يبقى الكتاب في «المكتبات»، ومعه موضع قراءتك وتمييزاتك وعلاماتك فيه. ويمكنك أن تعيده إلى الرئيسية متى شئت.'
      ) : (
        <>
          سيبقى الكتاب في «المحذوفة مؤخرًا» {days(KEEP_DAYS)}، ومعه موضع قراءتك وتمييزاتك وعلاماتك فيه، ثم يُمحى من هذا الجهاز.
        </>
      )}
    </ConfirmSheet>
  )
}
