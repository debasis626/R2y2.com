import { useState } from 'react';
import { Check, Copy, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
    setShowGuide(true);
  };

  const handleCopyCurrentUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={isInstallable ? 'Install app on your device' : 'Install on Mobile (PWA)'}
        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-400/40 hover:bg-sky-500/25 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Install App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#141826] border border-slate-700/90 p-5 shadow-2xl space-y-4 text-slate-100">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-300 shrink-0">
                  <Smartphone className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Install R2Y2 Portal on Mobile
                  </h3>
                  <p className="text-xs text-slate-400">
                    Runs full-screen like a native app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="p-3.5 rounded-xl bg-[#0e121e] border border-slate-800 space-y-2 text-xs text-slate-300">
                <p className="font-medium text-slate-100">iPhone / iPad (Safari):</p>
                <p>1. Tap the <strong>Share</strong> icon in Safari.</p>
                <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#0e121e] border border-slate-800 space-y-2 text-xs text-slate-300">
                <p className="font-medium text-slate-100">Android (Chrome / Edge / Firefox):</p>
                <p>1. Open this app URL directly in your mobile browser (outside preview frame).</p>
                <p>2. Tap browser menu (⋮) → <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
                <p className="text-slate-400 pt-1">
                  Need a standalone <span className="font-mono-tabular text-slate-200">.apk</span> file? Paste your live app URL into <strong>PWABuilder</strong> or wrap it with <strong>Android Studio / Capacitor</strong> to compile a signed Android APK.
                </p>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCurrentUrl}
                className="inline-flex items-center justify-center gap-1.5 flex-1 h-10 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'App URL Copied' : 'Copy App URL'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached shell active</span>
    </div>
  );
}
