import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/api';

export interface GoogleWalletPassViewProps {
  shopName: string;
  programName: string;
  primaryColor: string;
  logoUrl?: string;
  heroImageUrl?: string;
  customerName: string;
  metricLabel: string;
  metricValue: string;
  secondaryLabel: string;
  secondaryValue: string;
  rewardName: string;
  qrValue: string;
  serialNumber: string;
  saveUrl?: string;
  mode?: 'production' | 'sandbox';
  note?: string;
}

export function GoogleWalletLogoMark({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M21 7.5H3A1.5 1.5 0 0 0 1.5 9v7.5A3.5 3.5 0 0 0 5 20h14a3.5 3.5 0 0 0 3.5-3.5V9A1.5 1.5 0 0 0 21 7.5Z"
      />
      <path fill="#34A853" d="M3 5.5A1.5 1.5 0 0 1 4.5 4h15A1.5 1.5 0 0 1 21 5.5v2H3v-2Z" />
      <path fill="#FBBC04" d="M3 7.5h18v2.2l-6.6 2.8a4.5 4.5 0 0 1-4.8 0L3 9.7V7.5Z" />
      <path fill="#EA4335" d="M3 7.5h9v2.9L3 9.7V7.5Z" opacity="0.9" />
    </svg>
  );
}

function isColorLight(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.65;
}

export function GoogleWalletPassView({
  shopName,
  programName,
  primaryColor,
  logoUrl,
  heroImageUrl,
  customerName,
  metricLabel,
  metricValue,
  secondaryLabel,
  secondaryValue,
  rewardName,
  qrValue,
  serialNumber,
  saveUrl,
  mode = 'sandbox',
  note,
}: GoogleWalletPassViewProps) {
  const [qrUrl, setQrUrl] = useState('');
  const light = isColorLight(primaryColor);
  const textColor = light ? '#1F1F1F' : '#FFFFFF';
  const subTextColor = light ? 'rgba(31,31,31,0.72)' : 'rgba(255,255,255,0.78)';
  const resolvedLogo = resolveAssetUrl(logoUrl);
  const resolvedHero = resolveAssetUrl(heroImageUrl);
  const cleanCode = serialNumber.replace(/^FV-/, '');

  useEffect(() => {
    QRCode.toDataURL(qrValue, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then(setQrUrl)
      .catch(() => {});
  }, [qrValue]);

  return (
    <div className="mx-auto max-w-[360px] rounded-[28px] bg-[#131314] p-4 text-white shadow-2xl">
      {/* Top Google Wallet System Chrome */}
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <GoogleWalletLogoMark className="h-5 w-5" />
          <span className="text-sm font-medium tracking-tight text-white/90">Google Wallet</span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-white/80">
          <ShieldCheck className="h-3 w-3 text-[#8AB4F8]" />
          {mode === 'production' ? 'Live Pass' : 'Pass Preview'}
        </span>
      </div>

      {/* Authentic Google Wallet LoyaltyCard Material Pass */}
      <div
        className="overflow-hidden rounded-[22px] shadow-lg"
        style={{ backgroundColor: primaryColor, color: textColor }}
      >
        {/* Header Row */}
        <div className="flex items-center gap-3 px-5 pt-5 pb-4">
          {resolvedLogo ? (
            <img
              src={resolvedLogo}
              alt={shopName}
              className="h-9 w-9 shrink-0 rounded-full border border-black/10 bg-white object-cover"
            />
          ) : (
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/25 text-xs font-bold">
              {(shopName[0] || 'F').toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium" style={{ color: subTextColor }}>
              {shopName}
            </p>
            <p className="truncate text-[18px] font-semibold leading-tight">{programName}</p>
          </div>
        </div>

        {/* Loyalty Points + To Go Row */}
        <div className="grid grid-cols-2 gap-4 px-5 pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: subTextColor }}>
              {metricLabel}
            </p>
            <p className="mt-0.5 text-[24px] font-bold leading-none">{metricValue}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: subTextColor }}>
              {secondaryLabel}
            </p>
            <p className="mt-0.5 text-[18px] font-semibold leading-tight">{secondaryValue}</p>
          </div>
        </div>

        {/* Reward + Member Text Modules */}
        <div
          className="grid grid-cols-2 gap-3 border-t px-5 py-3 text-xs"
          style={{ borderColor: light ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.16)' }}
        >
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase" style={{ color: subTextColor }}>
              Reward
            </p>
            <p className="mt-0.5 truncate font-medium">{rewardName}</p>
          </div>
          <div className="min-w-0 text-right">
            <p className="text-[10px] font-semibold uppercase" style={{ color: subTextColor }}>
              Member
            </p>
            <p className="mt-0.5 truncate font-medium">{customerName}</p>
          </div>
        </div>

        {/* Google Wallet Barcode Tray */}
        <div className="px-5 pt-2 pb-5">
          <div className="mx-auto w-[184px] rounded-2xl bg-white p-3 text-center text-[#111111] shadow-xs">
            {qrUrl ? (
              <img src={qrUrl} alt="Google Wallet QR" className="mx-auto h-[152px] w-[152px]" />
            ) : (
              <div className="mx-auto h-[152px] w-[152px] rounded-lg bg-slate-100" />
            )}
            <p className="mt-1 font-mono text-[11px] font-semibold tracking-wider text-[#1F1F1F]">
              {cleanCode}
            </p>
          </div>
        </div>

        {/* Optional Bottom Hero Strip like Google Wallet Loyalty cards */}
        {resolvedHero && (
          <img src={resolvedHero} alt="" className="h-24 w-full object-cover" />
        )}
      </div>

      {/* Action / Status Footer */}
      {mode === 'production' && saveUrl ? (
        <a
          href={saveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-white px-5 text-sm font-semibold text-[#1F1F1F] transition hover:bg-white/90"
        >
          <GoogleWalletLogoMark className="h-5 w-5" />
          <span>Save to Google Wallet</span>
          <ExternalLink className="h-3.5 w-3.5 opacity-70" />
        </a>
      ) : (
        note && (
          <p className="mt-3 rounded-2xl bg-white/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-white/75">
            {note}
          </p>
        )
      )}
    </div>
  );
}
