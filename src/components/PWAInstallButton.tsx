import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Laptop,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isEmbedded, swActive, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '/';

  const handleCopyUrl = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard
        .writeText(currentUrl)
        .then(() => {
          setCopiedUrl(true);
          setTimeout(() => setCopiedUrl(false), 2200);
        })
        .catch(() => {});
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer ${
          isInstallable
            ? 'bg-story-gradient text-white shadow-xs'
            : 'border border-white/20 bg-white/10 hover:bg-white/15 text-[#FAF6F2]'
        }`}
        title={isInstallable ? 'Install HerCircle app' : 'Get HerCircle app'}
      >
        {isInstallable ? (
          <>
            <Download className="w-3.5 h-3.5" />
            <span>Install App</span>
          </>
        ) : (
          <>
            <Smartphone className="w-3.5 h-3.5 text-[#F472B6]" />
            <span>Get App</span>
          </>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1916]/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="bg-white border border-theme rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 my-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-theme-primary">
                  Mobile & Desktop App
                </p>
                <h3 id="pwa-guide-title" className="font-display text-xl font-semibold text-[#1E1916] mt-0.5">
                  Install HerCircle
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-[#6B5E57] hover:bg-theme-muted cursor-pointer"
                aria-label="Close install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInstallable ? (
              <div className="p-4 rounded-xl bg-theme-canvas border border-theme-primary space-y-3">
                <p className="text-sm text-[#1E1916]">
                  Ready to install directly to your home screen or desktop.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    await install();
                    setShowGuide(false);
                  }}
                  className="w-full py-2.5 rounded-xl bg-theme-primary text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Install HerCircle Now
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-theme-canvas border border-theme space-y-3">
                <div className="text-xs font-semibold text-[#1E1916]">
                  {isEmbedded ? 'Open in a full browser tab to install:' : 'Direct app link:'}
                </div>
                <p className="text-xs text-[#6B5E57] leading-relaxed">
                  {isEmbedded
                    ? 'Preview frames block app installs. Open or copy this link into a normal browser tab first.'
                    : 'Use your browser install button or open this link on mobile.'}
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={currentUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    aria-label="App URL"
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono-tabular bg-white border border-theme rounded-lg text-[#1E1916]"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-theme bg-white hover:bg-theme-muted text-xs font-semibold text-[#1E1916] shrink-0 cursor-pointer"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#2E6F5E]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-theme-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <span>Open App in New Tab</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            <div className="space-y-2.5 text-xs text-[#1E1916]">
              <div className={`p-3 rounded-xl border ${isIOS ? 'border-theme-primary bg-theme-canvas' : 'border-theme bg-theme-canvas'}`}>
                <div className="font-semibold flex items-center gap-2">
                  <Share className="w-4 h-4 text-theme-primary" />
                  iPhone / iPad (Safari)
                </div>
                <p className="text-[#6B5E57] mt-1">
                  Tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.
                </p>
              </div>

              <div className="p-3 rounded-xl border border-theme bg-theme-canvas">
                <div className="font-semibold flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-theme-primary" />
                  Android (Chrome)
                </div>
                <p className="text-[#6B5E57] mt-1">
                  Tap <strong>⋮</strong> → <strong>Install app</strong>.
                </p>
              </div>

              <div className="p-3 rounded-xl border border-theme bg-theme-canvas">
                <div className="font-semibold flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-theme-primary" />
                  Desktop (Chrome / Edge)
                </div>
                <p className="text-[#6B5E57] mt-1">
                  Click the <strong>Install</strong> icon in the address bar.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs text-[#2E6F5E] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {swActive ? 'App ready offline' : 'Installable web app'}
              </span>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 rounded-lg bg-theme-muted text-xs font-semibold text-[#1E1916] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
