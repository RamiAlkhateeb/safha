// Telling the developer about a problem or an idea: the two lines at the end of the library, and the sheet they open.
// The words are those of the other apps (FeedbackTexts in the repo Nxt.UI).
import { useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { KINDS, MAX_TEXT, NO_DRAFT, canSend, goodEmail, type FeedbackDraft, type FeedbackKind } from '../domain/feedback'
import { detailsNow, draftStore, sendFeedback } from '../state/feedback'
import { useStore } from '../state/persisted'
import { clearToast } from '../state/toast'
import { Icon } from './Icon'
import { Sheet } from './Sheet'

const WORDS: Record<FeedbackKind, { name: string; question: string; hint: string }> = {
  problem: { name: 'مشكلة', question: 'ما المشكلة؟', hint: 'ماذا فعلت، وماذا حدث؟' },
  idea: { name: 'فكرة', question: 'ماذا تحب أن ترى؟', hint: 'مثلًا: أتمنى لو أستطيع…' },
  other: { name: 'غير ذلك', question: 'ماذا تريد أن تقول؟', hint: 'اكتب رسالتك' },
}
const FAILED = {
  offline: 'لا يوجد اتصال. رسالتك محفوظة هنا إلى أن يعود.',
  many: 'أُرسلت رسائل كثيرة قبل قليل. رسالتك محفوظة هنا، حاول مرة أخرى لاحقًا.',
  email: 'تحقّق من البريد الإلكتروني.',
  other: 'تعذّر الإرسال. رسالتك محفوظة هنا، ويمكنك المحاولة مرة أخرى.',
}

export function Feedback() {
  const [kind, setKind] = useState<FeedbackKind | null>(null)
  const line = (k: FeedbackKind, icon: 'warning' | 'idea', name: string, hint: string) => (
    <button
      type="button"
      onClick={() => {
        clearToast()
        setKind(k)
      }}
    >
      <Icon name={icon} />
      <span>
        <b>{name}</b>
        <small>{hint}</small>
      </span>
    </button>
  )
  return (
    <section className="feedback" aria-labelledby="feedback-h">
      <h2 className="shelf-title" id="feedback-h">رأيك يهمنا</h2>
      <p className="shelf-note">تصل رسالتك إلى المطوّر مباشرة.</p>
      <div className="feedback-lines">
        {line('problem', 'warning', 'أبلغ عن مشكلة', 'شيء لا يعمل أو لا يظهر كما يجب')}
        {line('idea', 'idea', 'شارك فكرة', 'ما الذي يجعل التطبيق أفضل')}
      </div>
      {kind && <FeedbackSheet kind={kind} onClose={() => setKind(null)} />}
    </section>
  )
}

/** What was written before and not sent is still in it */
export function FeedbackSheet({ kind: first, onClose }: { kind: FeedbackKind; onClose: () => void }) {
  const draft = useStore(draftStore)
  const { pathname } = useLocation()
  const [kind, setKind] = useState(first)
  const [include, setInclude] = useState(true)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState<keyof typeof FAILED | null>(null)
  const [sent, setSent] = useState<{ number: string; reply: boolean } | null>(null)
  const [website, setWebsite] = useState('')
  const details = detailsNow(pathname)

  const write = (change: Partial<FeedbackDraft>) => {
    setFailed(null)
    draftStore.update((d) => ({ ...d, id: d.id || crypto.randomUUID(), ...change }))
  }

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (sending || !canSend(draft)) return
    if (!goodEmail(draft.email)) return setFailed('email')
    setSending(true)
    setFailed(null)
    const result = await sendFeedback({ ...draft, kind }, include ? details : null, website)
    setSending(false)
    if ('failed' in result) return setFailed(result.failed)
    setSent({ number: result.number, reply: draft.email.trim() !== '' })
    // the sheet may have been closed and opened again on the way: what was written since is another message, and stays
    draftStore.update((d) => (d.text === draft.text && d.email === draft.email ? NO_DRAFT : d))
  }

  if (sent)
    return (
      <Sheet title="وصلت رسالتك. شكرًا لك!" onClose={onClose}>
        <div className="feedback-sent" role="status">
          <Icon name="check" size={32} />
          <p>{sent.reply ? 'سنرد عليك بالبريد إذا لزم الأمر.' : 'وصلت رسالتك إلى المطوّر.'}</p>
          <p>
            رقم الرسالة: <bdi>{sent.number}</bdi>
          </p>
        </div>
        <button type="button" className="btn solid" autoFocus onClick={onClose}>
          إغلاق
        </button>
      </Sheet>
    )

  return (
    <Sheet title="أرسل رأيك" onClose={onClose}>
      <form className="feedback-form" noValidate onSubmit={(e) => void send(e)}>
        <div className="goals" role="group" aria-label="نوع الرسالة">
          {KINDS.map((k) => (
            <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>
              {WORDS[k].name}
            </button>
          ))}
        </div>
        <label className="field">
          {WORDS[kind].question}
          <textarea rows={5} maxLength={MAX_TEXT} dir="auto" placeholder={WORDS[kind].hint} value={draft.text} disabled={sending} onChange={(e) => write({ text: e.target.value })} />
        </label>
        <label className="field">
          بريدك الإلكتروني <small>(اختياري، للرد عليك فقط)</small>
          <input type="email" dir="ltr" autoComplete="email" maxLength={200} placeholder="name@example.com" aria-invalid={failed === 'email'} value={draft.email} disabled={sending} onChange={(e) => write({ email: e.target.value })} />
        </label>
        {/* Only programs see and fill in this one */}
        <input className="feedback-hidden" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} />
        {kind === 'problem' && (
          <>
            <label className="feedback-include">
              <input type="checkbox" checked={include} onChange={(e) => setInclude(e.target.checked)} />
              أرفق معلومات التطبيق مع البلاغ
            </label>
            {include && (
              <details>
                <summary>اعرض ما سيُرفق</summary>
                <dl>
                  {(
                    [
                      ['التطبيق', 'صفحة'],
                      ['الإصدار', details.version],
                      ['الصفحة', details.page],
                      ['الجهاز', details.device],
                      ['الشاشة', details.screen],
                      ['اللغة', details.language],
                    ] as const
                  ).map(([name, value]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>
                        <bdi>{value}</bdi>
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
          </>
        )}
        {failed && (
          <p className="feedback-failed" role="alert">
            {FAILED[failed]}
          </p>
        )}
        <button className="btn solid" disabled={sending || !canSend(draft)}>
          {sending ? 'جارٍ الإرسال…' : 'إرسال'}
        </button>
      </form>
    </Sheet>
  )
}
