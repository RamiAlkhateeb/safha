// A question before something is deleted: it goes only when the red button is tapped.
import { useEffect, useState, type ReactNode } from 'react'
import { Sheet } from '../components/Sheet'
import { TOO_SOON } from '../domain/deleted'

export function ConfirmSheet({
  title,
  action,
  children,
  onConfirm,
  onClose,
}: {
  title: ReactNode
  /** The red button's words */
  action: string
  children: ReactNode
  onConfirm: () => void
  onClose: () => void
}) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), TOO_SOON)
    return () => clearTimeout(timer)
  }, [])
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="ask">{children}</p>
      <button type="button" className="btn danger" onClick={onConfirm} disabled={!ready}>
        {action}
      </button>
      <button type="button" className="btn" onClick={onClose}>
        إلغاء
      </button>
    </Sheet>
  )
}
