import { holdToast, releaseToast, runToastAction, useToast } from '../state/toast'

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
      {msg?.action && (
        <button type="button" onClick={runToastAction}>
          {msg.action.label}
        </button>
      )}
    </div>
  )
}
