import { useToast } from '../state/toast'

export function Toaster() {
  const msg = useToast()
  return (
    <div className="toast" role="status" aria-live="polite" hidden={!msg}>
      {msg?.text}
    </div>
  )
}
