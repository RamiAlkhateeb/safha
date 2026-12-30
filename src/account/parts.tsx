// What the account screens are made of.
import { useCallback, useEffect, type InputHTMLAttributes, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { passwordChecks } from '../domain/auth'

export function Screen({ title, back = '/', children }: { title: string; back?: string; children: ReactNode }) {
  const { key: visit } = useLocation()
  const navigate = useNavigate()
  // as when leaving a library: back in the history, or to the screen before it when it was opened from its address
  const leave = useCallback(() => {
    if (visit === 'default') void navigate(back, { replace: true })
    else void navigate(-1)
  }, [visit, navigate, back])
  useEffect(() => {
    void scrollTo(0, 0)
  }, [])
  return (
    <div className="library">
      <header className="topbar lib-top">
        <button type="button" className="icon-btn" onClick={leave} aria-label="رجوع">
          <Icon name="back" />
        </button>
      </header>
      <main className="wrap account">
        <h1 className="lib-name">{title}</h1>
        {children}
      </main>
    </div>
  )
}

export function Field({ label, error, id, ...input }: { label: string; error?: string; id: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <>
      <label className="field">
        {label}
        <input {...input} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />
      </label>
      {error && (
        <p className="error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </>
  )
}

export function PasswordRules({ password }: { password: string }) {
  const ok = passwordChecks(password)
  const rule = (done: boolean, text: string) => (
    <li className={done ? 'ok' : ''}>
      <Icon name={done ? 'check' : 'close'} size={14} />
      {text}
      <span className="sr">{done ? ' (تحقّق)' : ' (ناقص)'}</span>
    </li>
  )
  return (
    <ul className="rules" aria-label="شروط كلمة المرور">
      {rule(ok.length, '٨ أحرف على الأقل')}
      {rule(ok.number, 'رقم واحد')}
      {rule(ok.letter, 'حرف واحد')}
    </ul>
  )
}
