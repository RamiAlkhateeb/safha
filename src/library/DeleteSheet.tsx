// Asks before an added book is deleted: the book goes only when "احذف الكتاب" is tapped. It goes to the deleted books
// first (RecentlyDeletedSheet), so the sheet says how long it can be put back.
import { Sheet } from '../components/Sheet'
import { KEEP_DAYS, days } from '../domain/deleted'

export function DeleteSheet({ title, onDelete, onClose }: { title: string; onDelete: () => void; onClose: () => void }) {
  return (
    <Sheet
      title={
        <>
          حذف «<bdi>{title}</bdi>»؟
        </>
      }
      onClose={onClose}
    >
      <p className="ask">
        سيبقى الكتاب في «المحذوفة مؤخرًا» {days(KEEP_DAYS)}، ومعه موضع قراءتك وتمييزاتك وعلاماتك فيه، ثم يُمحى من هذا الجهاز.
      </p>
      <button type="button" className="btn danger" onClick={onDelete}>
        احذف الكتاب
      </button>
      <button type="button" className="btn" onClick={onClose}>
        إلغاء
      </button>
    </Sheet>
  )
}
