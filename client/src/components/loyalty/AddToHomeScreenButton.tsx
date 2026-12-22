import { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Download, MoreVertical, PlusSquare, Share } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function AddToHomeScreenButton({
  businessName,
  publicToken,
  themeColor = '#111111',
}: {
  businessName: string;
  publicToken: string;
  themeColor?: string;
}) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(() => isStandaloneMode());
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Dynamically point the web app manifest to THIS exact loyalty card URL
  useEffect(() => {
    if (typeof window === 'undefined' || !publicToken) return;
    const origin = window.location.origin;
    const shortName = (businessName || 'LOYORA').trim().slice(0, 12) || 'LOYORA';
    const cardManifest = {
      name: `${businessName || 'LOYORA'} Loyalty Card`,
      short_name: shortName,
      description: `Open your ${businessName || 'LOYORA'} loyalty card with one tap.`,
      start_url: `${origin}/card/${publicToken}`,
      scope: `${origin}/`,
      display: 'standalone',
      background_color: '#FFFFFF',
      theme_color: themeColor,
      icons: [
        { src: `${origin}/pwa-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
        { src: `${origin}/pwa-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        { src: `${origin}/pwa-icon.svg`, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      ],
    };

    const blob = new Blob([JSON.stringify(cardManifest)], { type: 'application/manifest+json' });
    const blobUrl = URL.createObjectURL(blob);

    let manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const previousHref = manifestLink?.getAttribute('href') ?? '/manifest.webmanifest';
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }
    manifestLink.href = blobUrl;

    const appleTitle = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
    const prevAppleTitle = appleTitle?.content ?? 'LOYORA Card';
    if (appleTitle) appleTitle.content = shortName;

    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const prevTheme = themeMeta?.content ?? '#111111';
    if (themeMeta) themeMeta.content = themeColor;

    const prevTitle = document.title;
    document.title = `${businessName} — Loyalty Card`;

    return () => {
      if (manifestLink) manifestLink.href = previousHref;
      if (appleTitle) appleTitle.content = prevAppleTitle;
      if (themeMeta) themeMeta.content = prevTheme;
      document.title = prevTitle;
      URL.revokeObjectURL(blobUrl);
    };
  }, [businessName, publicToken, themeColor]);

  // Listen for native Android/Chrome install prompt + installed confirmation
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setGuideOpen(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function handleAddClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setInstalled(true);
        }
      } finally {
        setDeferredPrompt(null);
      }
      return;
    }
    setGuideOpen(true);
  }

  const cardUrl = typeof window !== 'undefined' ? `${window.location.origin}/card/${publicToken}` : '';
  const isIos = isIosDevice();

  if (installed) {
    return (
      <div className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-5 text-sm font-bold text-emerald-800">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>Added to your home screen</span>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleAddClick()}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-bold text-white transition hover:bg-[#222222] active:scale-[0.99]"
      >
        <Download className="h-4 w-4 text-[#B8F000]" />
        <span>Add to Home Screen</span>
      </button>

      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title={`Save ${businessName} Card`}
        description="Pin this card directly to your phone's home screen for instant one-tap access — no app store needed."
      >
        <div className="space-y-4 text-sm text-[#111111]">
          {isIos ? (
            <ol className="space-y-3 rounded-2xl border border-[#E3E3DD] bg-[#F4F3EE] p-4 text-xs leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#111111] text-[11px] font-bold text-[#B8F000]">
                  1
                </span>
                <span>
                  Tap the <strong className="inline-flex items-center gap-1"><Share className="h-3.5 w-3.5" /> Share</strong> button at the bottom of Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#111111] text-[11px] font-bold text-[#B8F000]">
                  2
                </span>
                <span>
                  Scroll down and tap <strong className="inline-flex items-center gap-1"><PlusSquare className="h-3.5 w-3.5" /> Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#111111] text-[11px] font-bold text-[#B8F000]">
                  3
                </span>
                <span>
                  Tap <strong>Add</strong> in the top-right corner. Your card will appear on your home screen like an app.
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-3 rounded-2xl border border-[#E3E3DD] bg-[#F4F3EE] p-4 text-xs leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#111111] text-[11px] font-bold text-[#B8F000]">
                  1
                </span>
                <span>
                  Tap the browser menu <strong className="inline-flex items-center gap-0.5"><MoreVertical className="h-3.5 w-3.5" /> (3 dots)</strong> at the top-right corner.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#111111] text-[11px] font-bold text-[#B8F000]">
                  2
                </span>
                <span>
                  Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#111111] text-[11px] font-bold text-[#B8F000]">
                  3
                </span>
                <span>
                  Confirm by tapping <strong>Add</strong>. This exact loyalty card will open with one tap.
                </span>
              </li>
            </ol>
          )}

          {cardUrl && (
            <div className="space-y-2 border-t border-[#E3E3DD] pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5F5F59]">
                Or copy your card link
              </p>
              <div className="flex items-center gap-2 rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] p-2">
                <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#111111]">
                  {cardUrl}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard.writeText(cardUrl);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedLink ? 'Copied!' : 'Copy'}
                </Button>
              </div>
            </div>
          )}

          <Button type="button" variant="primary" className="w-full" onClick={() => setGuideOpen(false)}>
            Got it
          </Button>
        </div>
      </Modal>
    </>
  );
}
