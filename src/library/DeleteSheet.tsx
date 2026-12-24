// Asks before an added book is deleted: the book goes only when "احذف الكتاب" is tapped.
import { Sheet } from '../components/Sheet'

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
      <p className="ask">سيُحذف الكتاب من هذا الجهاز، ومعه موضع قراءتك وتمييزاتك وعلاماتك فيه.</p>
      <button type="button" className="btn danger" onClick={onDelete}>
        احذف الكتاب
      </button>
      <button type="button" className="btn" onClick={onClose}>
        إلغاء
      </button>
    </Sheet>
  )
}
