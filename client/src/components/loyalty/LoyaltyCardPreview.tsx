import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Award,
  Calendar,
  Check,
  Gift,
  Percent,
  Sparkles,
  Ticket,
  Wallet,
} from 'lucide-react';
import type { CardType } from '@fourthvisit/shared';
import { resolveAssetUrl } from '@/lib/api';
import { cn } from '@/lib/cn';
import { SpinWheel, type SpinWheelSlice } from './SpinWheel';

export interface LoyaltyCardPreviewProps {
  cardType: CardType;
  shopName: string;
  categoryLabel?: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl?: string;
  heroImageUrl?: string;
  rewardName?: string;
  totalStamps?: number;
  currentStamps?: number;
  pointsBalance?: number;
  tierName?: string;
  prepaidBalanceCents?: number;
  membershipRemaining?: number;
  membershipTotal?: number;
  visitPackRemaining?: number;
  visitPackTotal?: number;
  couponTitle?: string;
  spinSpinsAvailable?: number;
  spinPrizes?: SpinWheelSlice[];
  visitsRequiredPerSpin?: number;
  visitsTowardSpin?: number;
  levelTiers?: Array<{ name: string; color?: string }>;
  topUpBonusPercent?: number;
  membershipPlanLabel?: string;
  visitPackName?: string;
  customerName?: string;
  address?: string;
  qrValue?: string;
  passCode?: string;
  className?: string;
}

function getContrastText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#F8FAFC';
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65 ? '#111111' : '#F8FAFC';
}

function getScallopedAccentColor(primaryColor: string, secondaryColor: string, isLightBg: boolean): string {
  if (!isLightBg) return secondaryColor;
  // On very light backgrounds, bright neon like #B8F000 is slightly low contrast for small labels;
  // keep #B8F000 if dark, or darken slightly for small uppercase labels when bg is light
  if (secondaryColor.toUpperCase() === '#B8F000' && primaryColor.toUpperCase() !== '#111111') {
    return '#2F7D4A';
  }
  return secondaryColor;
}

export function LoyaltyCardPreview({
  cardType,
  shopName,
  primaryColor,
  secondaryColor,
  logoUrl,
  heroImageUrl,
  rewardName = 'A free coffee',
  totalStamps = 8,
  currentStamps = 3,
  pointsBalance = 240,
  tierName = 'Gold Regular',
  prepaidBalanceCents = 4500,
  membershipRemaining = 6,
  membershipTotal = 8,
  visitPackRemaining = 7,
  visitPackTotal = 10,
  couponTitle = '20% Off Next Visit',
  spinSpinsAvailable = 1,
  spinPrizes,
  visitsRequiredPerSpin = 1,
  visitsTowardSpin = 0,
  levelTiers,
  topUpBonusPercent = 10,
  membershipPlanLabel,
  visitPackName,
  customerName = 'Alex R.',
  qrValue = 'loyora://preview-pass',
  passCode = 'HT3K7J',
  className,
}: LoyaltyCardPreviewProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const textColor = getContrastText(primaryColor);
  const isLightBg = textColor === '#111111';
  const labelAccent = getScallopedAccentColor(primaryColor, secondaryColor, isLightBg);
  const stampFill = labelAccent;
  const stampIconText = getContrastText(stampFill);
  const resolvedLogoUrl = resolveAssetUrl(logoUrl);
  const resolvedHeroUrl = resolveAssetUrl(heroImageUrl);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrValue, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrValue]);

  const cappedStamps =
    cardType === 'spin_to_win'
      ? Math.max(1, Math.min(20, visitsRequiredPerSpin))
      : Math.max(2, Math.min(20, totalStamps));
  const filledCount = Math.max(0, Math.min(cappedStamps, currentStamps));
  const remainingStamps = Math.max(0, cappedStamps - filledCount);
  const stampCols = cappedStamps <= 5 ? cappedStamps : cappedStamps <= 10 ? 5 : 6;
  const initials = (shopName || 'FV')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'FV';

  const topRightLabel =
    cardType === 'stamp' || cardType === 'spin_to_win'
      ? 'STAMPS'
      : cardType === 'points'
        ? 'POINTS'
        : cardType === 'prepaid'
          ? 'BALANCE'
          : cardType === 'membership'
            ? 'LEFT'
            : cardType === 'visit_pack'
              ? 'VISITS'
              : cardType === 'levels'
                ? 'LEVEL'
                : 'COUPON';

  const topRightValue =
    cardType === 'stamp' || cardType === 'spin_to_win'
      ? `${filledCount}/${cappedStamps}`
      : cardType === 'points'
        ? `${pointsBalance.toLocaleString()}`
        : cardType === 'prepaid'
          ? `₹${(prepaidBalanceCents / 100).toFixed(2)}`
          : cardType === 'membership'
            ? `${membershipRemaining}/${membershipTotal}`
            : cardType === 'visit_pack'
              ? `${visitPackRemaining}/${visitPackTotal}`
              : cardType === 'levels'
                ? tierName
                : 'Ready';

  const leftMetaLabel =
    cardType === 'coupon'
      ? 'OFFER'
      : cardType === 'levels'
        ? 'PERK'
        : cardType === 'spin_to_win'
          ? 'WHEEL'
          : 'REWARD';
  const leftMetaValue = cardType === 'coupon' ? couponTitle : rewardName;

  const midMetaLabel =
    cardType === 'stamp' || cardType === 'spin_to_win'
      ? 'TO GO'
      : cardType === 'points'
        ? 'STATUS'
        : 'PASS';
  const midMetaValue =
    cardType === 'stamp'
      ? remainingStamps === 0
        ? 'Ready!'
        : `${remainingStamps} to go`
      : cardType === 'spin_to_win'
        ? spinSpinsAvailable > 0 || remainingStamps === 0
          ? 'Spin ready!'
          : `${remainingStamps} to spin`
        : cardType === 'membership' || cardType === 'visit_pack'
          ? 'Active'
          : cardType === 'prepaid'
            ? `+${topUpBonusPercent}% bonus`
            : 'Verified';

  const cleanPassCode = passCode.replace(/^FV-/, '').slice(0, 8) || 'HT3K7J';

  return (
    <div
      className={cn(
        'relative mx-auto w-full max-w-[356px] overflow-hidden rounded-[24px] border shadow-[0_24px_54px_-18px_rgba(17,17,17,0.22)] transition-all duration-200 select-none',
        isLightBg ? 'border-black/6' : 'border-white/15',
        className,
      )}
      style={{
        backgroundColor: primaryColor,
        color: textColor,
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      {/* Top Header Strip */}
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {resolvedLogoUrl ? (
            <img
              src={resolvedLogoUrl}
              alt={`${shopName} logo`}
              className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-black/10 bg-white"
            />
          ) : (
            <div
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-xs"
              style={{
                backgroundColor: stampFill,
                color: stampIconText,
              }}
            >
              <span
                className="pointer-events-none absolute inset-[3px] rounded-full border border-dashed"
                style={{
                  borderColor: isLightBg ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.45)',
                }}
              />
              <span className="text-[11px] font-extrabold tracking-tight">{initials}</span>
            </div>
          )}
          <span className="truncate text-[16px] font-bold tracking-tight">
            {shopName || 'Your Shop'}
          </span>
        </div>

        <div className="shrink-0 text-right leading-tight">
          <p
            className="text-[10px] font-bold uppercase tracking-[0.06em]"
            style={{ color: labelAccent }}
          >
            {topRightLabel}
          </p>
          <p className="text-[20px] font-bold tracking-tight tabular-nums">{topRightValue}</p>
        </div>
      </div>

      {/* Optional Uploaded Business Hero Banner */}
      {resolvedHeroUrl && (
        <div className="relative h-24 w-full overflow-hidden">
          <img
            src={resolvedHeroUrl}
            alt={shopName || 'Business banner'}
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />
        </div>
      )}

      {/* Full-Width Diagonal-Striped Middle Stamp / Card Band */}
      <div
        className="w-full px-5 py-4"
        style={{
          backgroundImage: isLightBg
            ? 'repeating-linear-gradient(-45deg, rgba(17,17,17,0.035) 0px, rgba(17,17,17,0.035) 1px, transparent 1px, transparent 9px)'
            : 'repeating-linear-gradient(-45deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 9px)',
          backgroundColor: isLightBg ? 'rgba(17,17,17,0.03)' : 'rgba(0,0,0,0.18)',
        }}
      >
        {cardType === 'stamp' && (
          <div
            className="grid gap-2.5"
            style={{
              gridTemplateColumns: `repeat(${stampCols}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: cappedStamps }).map((_, idx) => {
              const filled = idx < filledCount;
              const isGiftSlot = idx === cappedStamps - 1;

              if (filled) {
                return (
                  <div
                    key={idx}
                    className="relative flex aspect-square items-center justify-center rounded-full shadow-xs"
                    style={{
                      backgroundColor: stampFill,
                      color: stampIconText,
                    }}
                  >
                    <span
                      className="pointer-events-none absolute inset-[2.5px] rounded-full border"
                      style={{
                        borderColor:
                          stampIconText === '#111111'
                            ? 'rgba(17,17,17,0.35)'
                            : 'rgba(255,255,255,0.75)',
                      }}
                    />
                    <Check className="h-4 w-4 stroke-[2.8]" />
                  </div>
                );
              }

              if (isGiftSlot) {
                return (
                  <div
                    key={idx}
                    className="flex aspect-square items-center justify-center rounded-full border-[1.5px] border-dashed"
                    style={{
                      backgroundColor: `${stampFill}26`,
                      borderColor: stampFill,
                      color: textColor,
                    }}
                  >
                    <Gift className="h-4 w-4" />
                  </div>
                );
              }

              return (
                <div
                  key={idx}
                  className="flex aspect-square items-center justify-center rounded-full border-[1.5px] border-dashed text-[13px] font-semibold"
                  style={{
                    borderColor: isLightBg ? 'rgba(17,17,17,0.28)' : 'rgba(255,255,255,0.32)',
                    color: isLightBg ? 'rgba(17,17,17,0.65)' : 'rgba(255,255,255,0.75)',
                  }}
                >
                  {idx + 1}
                </div>
              );
            })}
          </div>
        )}

        {cardType === 'spin_to_win' && (
          <div className="space-y-3">
            <div
              className="grid gap-2.5"
              style={{
                gridTemplateColumns: `repeat(${stampCols}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: cappedStamps }).map((_, idx) => {
                const filled = idx < filledCount;
                const isSpinSlot = idx === cappedStamps - 1;

                if (filled) {
                  return (
                    <div
                      key={idx}
                      className="relative flex aspect-square items-center justify-center rounded-full shadow-xs"
                      style={{
                        backgroundColor: stampFill,
                        color: stampIconText,
                      }}
                    >
                      <span
                        className="pointer-events-none absolute inset-[2.5px] rounded-full border"
                        style={{
                          borderColor:
                            stampIconText === '#111111'
                              ? 'rgba(17,17,17,0.35)'
                              : 'rgba(255,255,255,0.75)',
                        }}
                      />
                      {isSpinSlot ? (
                        <Sparkles className="h-4 w-4 stroke-[2.5]" />
                      ) : (
                        <Check className="h-4 w-4 stroke-[2.8]" />
                      )}
                    </div>
                  );
                }

                if (isSpinSlot) {
                  return (
                    <div
                      key={idx}
                      className="flex aspect-square items-center justify-center rounded-full border-[1.5px] border-dashed"
                      style={{
                        backgroundColor: `${stampFill}26`,
                        borderColor: stampFill,
                        color: textColor,
                      }}
                    >
                      <Sparkles className="h-4 w-4" />
                    </div>
                  );
                }

                return (
                  <div
                    key={idx}
                    className="flex aspect-square items-center justify-center rounded-full border-[1.5px] border-dashed text-[13px] font-semibold"
                    style={{
                      borderColor: isLightBg ? 'rgba(17,17,17,0.28)' : 'rgba(255,255,255,0.32)',
                      color: isLightBg ? 'rgba(17,17,17,0.65)' : 'rgba(255,255,255,0.75)',
                    }}
                  >
                    {idx + 1}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold opacity-90">
              <div className="flex items-center gap-2">
                <SpinWheel
                  prizes={
                    spinPrizes && spinPrizes.length >= 2
                      ? spinPrizes
                      : [
                          { id: 'd1', label: 'Free Drink', color: stampFill },
                          { id: 'd2', label: '10% Off', color: '#1C1C1A' },
                          { id: 'd3', label: 'Free Pastry', color: '#B8F000' },
                          { id: 'd4', label: 'Try Again', color: '#8B5CF6' },
                        ]
                  }
                  size="xs"
                  showPointer={false}
                  className="!h-7 !w-7 [&>div]:!h-7 [&>div]:!w-7"
                />
                <span>
                  {spinSpinsAvailable > 0 || remainingStamps === 0
                    ? 'Card full — spin the wheel!'
                    : `${remainingStamps} more stamp${remainingStamps === 1 ? '' : 's'} to spin`}
                </span>
              </div>
              <span className="shrink-0 opacity-75">
                {spinPrizes?.length ?? 0} prizes
              </span>
            </div>
          </div>
        )}

        {cardType === 'points' && (
          <div className="space-y-2 py-1">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight tabular-nums">
                {pointsBalance}
              </span>
              <span className="text-xs font-semibold opacity-75">pts available</span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: isLightBg ? 'rgba(17,17,17,0.12)' : 'rgba(255,255,255,0.18)' }}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, Math.round((pointsBalance / 500) * 100))}%`,
                  backgroundColor: stampFill,
                }}
              />
            </div>
          </div>
        )}

        {cardType === 'levels' && (
          <div className="space-y-2 py-1">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5" style={{ color: labelAccent }} />
              <span className="text-lg font-bold">{tierName}</span>
            </div>
            <div className="flex gap-1.5">
              {(levelTiers && levelTiers.length > 0
                ? levelTiers.slice(0, 4).map((t) => t.name)
                : ['Member', 'Silver', 'Gold']
              ).map((lvl, idx, arr) => (
                <div
                  key={`${lvl}-${idx}`}
                  className="flex-1 truncate rounded-md px-1 py-1 text-center text-[10px] font-semibold"
                  style={{
                    backgroundColor:
                      idx === arr.length - 1
                        ? stampFill
                        : isLightBg
                          ? 'rgba(17,17,17,0.08)'
                          : 'rgba(255,255,255,0.14)',
                    color: idx === arr.length - 1 ? stampIconText : textColor,
                  }}
                >
                  {lvl}
                </div>
              ))}
            </div>
          </div>
        )}

        {cardType === 'prepaid' && (
          <div className="space-y-1 py-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-75">
              <Wallet className="h-3.5 w-3.5" style={{ color: labelAccent }} />
              Prepaid Wallet
            </div>
            <p className="text-3xl font-extrabold tabular-nums">
              ₹{(prepaidBalanceCents / 100).toFixed(2)}
            </p>
          </div>
        )}

        {cardType === 'membership' && (
          <div className="space-y-1 py-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-75">
              <Calendar className="h-3.5 w-3.5" style={{ color: labelAccent }} />
              {membershipPlanLabel || 'Membership Allowance'}
            </div>
            <p className="text-2xl font-extrabold">
              {membershipRemaining} / {membershipTotal} visits left
            </p>
          </div>
        )}

        {cardType === 'visit_pack' && (
          <div className="space-y-1 py-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-75">
              <Ticket className="h-3.5 w-3.5" style={{ color: labelAccent }} />
              {visitPackName || 'Bundle Credits'}
            </div>
            <p className="text-2xl font-extrabold">
              {visitPackRemaining} of {visitPackTotal} remaining
            </p>
          </div>
        )}

        {cardType === 'coupon' && (
          <div className="space-y-1 py-1 text-center">
            <Percent className="mx-auto h-5 w-5" style={{ color: labelAccent }} />
            <p className="text-lg font-extrabold">{couponTitle}</p>
            <p className="text-[11px] opacity-75">Single-use voucher · Valid in-store</p>
          </div>
        )}
      </div>

      {/* 3-Column Info Row (REWARD | TO GO | MEMBER) */}
      <div className="grid grid-cols-3 gap-2 px-5 pt-4 pb-2">
        <div className="min-w-0">
          <p
            className="text-[9.5px] font-bold uppercase tracking-[0.06em]"
            style={{ color: labelAccent }}
          >
            {leftMetaLabel}
          </p>
          <p className="mt-0.5 truncate text-[14px] font-medium">{leftMetaValue}</p>
        </div>
        <div className="min-w-0">
          <p
            className="text-[9.5px] font-bold uppercase tracking-[0.06em]"
            style={{ color: labelAccent }}
          >
            {midMetaLabel}
          </p>
          <p className="mt-0.5 truncate text-[14px] font-medium">{midMetaValue}</p>
        </div>
        <div className="min-w-0 text-right">
          <p
            className="text-[9.5px] font-bold uppercase tracking-[0.06em]"
            style={{ color: labelAccent }}
          >
            MEMBER
          </p>
          <p className="mt-0.5 truncate text-[14px] font-medium">{customerName}</p>
        </div>
      </div>

      {/* Centered White QR Block with Code Below */}
      <div className="px-5 pt-4 pb-6">
        <div className="mx-auto w-[156px] rounded-2xl bg-white p-2.5 text-center shadow-xs">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Loyalty pass QR"
              className="mx-auto h-[132px] w-[132px] object-contain"
            />
          ) : (
            <div className="mx-auto h-[132px] w-[132px] rounded-lg bg-slate-100" />
          )}
          <p className="mt-1 font-mono text-[11px] font-semibold tracking-wider text-[#111111]">
            {cleanPassCode}
          </p>
        </div>
      </div>
    </div>
  );
}
