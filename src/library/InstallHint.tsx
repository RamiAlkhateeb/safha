// The library's offer to install Safha on the home screen, until it is put away. Chrome and Edge install from our
// button; on an iPhone or iPad it is the share sheet's "Add to Home Screen", so the card says where to find it.
import { Icon } from '../components/Icon'
import { useStore } from '../state/persisted'
import { install, useInstall } from '../state/pwa'
import { prefsStore } from '../state/reading'

/** `kept`: there are added books, highlights or places in books on this device */
export function InstallHint({ kept }: { kept: boolean }) {
  const how = useInstall()
  const { installHint: closed } = useStore(prefsStore)
  // Chrome's installed app shares the browser's storage: wait until there is something to keep, not on a first visit.
  // An iPhone's home-screen app has storage of its own, apart from the browser's, so there it is better said early.
  if (!how || closed || (how === 'button' && !kept)) return null
  const close = () => prefsStore.update((p) => ({ ...p, installHint: true }))

  return (
    <aside className="install" aria-labelledby="install-h">
      <div>
        <h2 id="install-h">{how === 'button' ? 'ثبّت صفحة على جهازك' : 'أضف صفحة إلى شاشتك الرئيسية'}</h2>
        {how === 'button' ? (
          <p>تفتحها من شاشتك الرئيسية كأي تطبيق، ملء الشاشة، ولو بلا إنترنت.</p>
        ) : (
          <p>
            من زر المشاركة <Icon name="share" size={18} /> اختر «إضافة إلى الشاشة الرئيسية»، فتفتحها كأي تطبيق، ملء
            الشاشة، ولو بلا إنترنت.
            {kept && ' أمّا ما في هذا المتصفح من كتب وتمييزات فيبقى فيه، ولا ينتقل إلى التطبيق.'}
          </p>
        )}
      </div>
      {how === 'button' && (
        <button type="button" className="go solid" onClick={() => void install()}>
          ثبّت
        </button>
      )}
      <button type="button" className="icon-btn install-close" aria-label="إخفاء" onClick={close}>
        <Icon name="close" size={20} />
      </button>
    </aside>
  )
}
