// "المحذوفة مؤخرًا": added books that were deleted, to put back or to erase now. Each is erased by itself KEEP_DAYS after
// it was deleted (src/state/library.ts). Free books are not here: they have their own way back, on their shelf.
import { useEffect, useState, type MouseEvent } from 'react'
import { Cover } from '../components/Cover'
import { Sheet } from '../components/Sheet'
import { KEEP_DAYS, days, daysLeft } from '../domain/deleted'
import type { BookMeta } from '../domain/types'
import { eraseUpload, restoreUpload } from '../state/library'
import { clearToast, toast } from '../state/toast'

/** The confirming button comes up under the finger: a tap this soon (ms) is the end of a double tap, not an answer */
const TOO_SOON = 500

export function RecentlyDeletedSheet({ books, onClose }: { books: BookMeta[]; onClose: () => void }) {
  /** The book whose erasing waits for a second tap: it can't be undone */
  const [sure, setSure] = useState<{ id: string; at: number } | null>(null)
  // the message from the library ("حُذف الكتاب") would cover the list
  useEffect(clearToast, [])
  const none = books.length === 0
  useEffect(() => {
    if (none) onClose()
  }, [none, onClose])

  const run = async (e: MouseEvent, act: () => Promise<void>, done: string, failed: string) => {
    // the button goes with its book: the sheet keeps the focus
    ;(e.currentTarget.closest('[role="dialog"]') as HTMLElement | null)?.focus()
    try {
      await act()
      toast(done)
    } catch {
      toast(failed)
    }
  }

  return (
    <Sheet title="المحذوفة مؤخرًا" onClose={onClose}>
      <p className="fine">
        تبقى الكتب المحذوفة هنا {days(KEEP_DAYS)}، ثم تُمحى من هذا الجهاز مع مكانك وتمييزاتك فيها.
      </p>
      <ul className="deleted">
        {books.map((b) => (
          <li key={b.id}>
            <Cover book={b} />
            <div>
              <b dir="auto">{b.title}</b>
              <small>يُمحى بعد {days(Math.max(1, daysLeft(b.deleted ?? 0, Date.now())))}</small>
              <div className="deleted-act">
                <button
                  type="button"
                  className="link-btn"
                  aria-label={`أعد «${b.title}»`}
                  onClick={(e) => run(e, () => restoreUpload(b.id), 'عاد الكتاب إلى مكتبتك', 'تعذّرت إعادة الكتاب. حاول مرة أخرى.')}
                >
                  أعد
                </button>
                {sure?.id === b.id ? (
                  <button
                    type="button"
                    className="link-btn danger"
                    aria-label={`أكّد الحذف النهائي: «${b.title}»`}
                    onClick={(e) => {
                      if (e.timeStamp - sure.at > TOO_SOON) void run(e, () => eraseUpload(b.id), 'حُذف الكتاب نهائيًّا', 'تعذّر حذف الكتاب. حاول مرة أخرى.')
                    }}
                  >
                    أكّد الحذف النهائي
                  </button>
                ) : (
                  <button
                    type="button"
                    className="link-btn quiet"
                    aria-label={`احذف «${b.title}» نهائيًّا`}
                    onClick={(e) => setSure({ id: b.id, at: e.timeStamp })}
                  >
                    احذف نهائيًّا
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
