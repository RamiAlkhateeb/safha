import { holdToast, releaseToast, undoToast, useToast } from '../state/toast'

export function Toaster() {
  const msg = useToast()
  return (
    <div
      className="toast"
      role="status"
      aria-live="polite"
      hidden={!msg}
      onPointerEnter={holdToast}
      onPointerLeave={releaseToast}
      onFocus={holdToast}
      onBlur={releaseToast}
    >
      {msg?.text}
      {msg?.undo && (
        <button type="button" onClick={undoToast}>
          تراجع
        </button>
      )}
    </div>
  )
}
