import { useEffect, useState } from 'react';
import { Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'derby_install_dismissed';
const DISMISS_DAYS = 14;
const SHOW_AFTER_MS = 15_000; // not right away: let the visitor look at the site first

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function recentlyDismissed(): boolean {
  try {
    const t = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return t > 0 && Date.now() - t < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

/**
 * A small bar that offers to install Derby on the phone's home screen.
 * Android / Chrome: an "install" button. iPhone: short instructions (Safari has no install button).
 * Hidden when already installed, and for 14 days after the visitor closes it.
 */
export default function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ready, setReady] = useState(false);
  const [closed, setClosed] = useState(false);
  const ios = typeof navigator !== 'undefined' && isIos();

  useEffect(() => {
    if (isStandalone() || recentlyDismissed()) return;

    const onPrompt = (e: Event) => {
      e.preventDefault(); // we show our own button instead of the browser's
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    const timer = window.setTimeout(() => setReady(true), SHOW_AFTER_MS);

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.clearTimeout(timer);
    };
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
    setClosed(true);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice.catch(() => undefined);
    setDeferred(null);
    setClosed(true);
  };

  if (closed || !ready || (!deferred && !ios) || isStandalone()) return null;

  return (
    <div className="fixed bottom-3 inset-x-3 z-50 flex justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-md glass-card border-accent-500/40 p-3 flex items-center gap-3 shadow-2xl">
        <img src="/derby-icon.svg" alt="" className="w-10 h-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white">Derby وەک ئەپ دابمەزرێنە</p>
          <p className="text-[11px] text-slatey-300 leading-5">
            {deferred ? (
              'لەسەر شاشەی سەرەکی، بۆ دەستپێگەیشتنی خێراتر.'
            ) : (
              <>
                دوگمەی <Share className="inline w-3 h-3" /> دابگرە، پاشان{' '}
                <span dir="ltr" className="font-bold text-white">
                  Add to Home Screen
                </span>
                {' '}هەڵبژێرە.
              </>
            )}
          </p>
        </div>
        {deferred && (
          <button
            onClick={install}
            className="px-3 py-2 rounded-lg bg-accent-500 hover:bg-accent-400 text-xs font-bold shrink-0 transition-colors"
          >
            دابمەزرێنە
          </button>
        )}
        <button
          onClick={dismiss}
          aria-label="Close"
          className="p-1 text-slatey-400 hover:text-white shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
