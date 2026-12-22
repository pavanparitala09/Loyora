import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Gift, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { SpinWheel, type SpinWheelSlice } from '@/components/loyalty/SpinWheel';

export type ReferenceCardSlug =
  | 'stamp'
  | 'challenge'
  | 'spin_to_win'
  | 'points'
  | 'levels'
  | 'prepaid'
  | 'membership'
  | 'visit_pack'
  | 'coupon';

export interface ReferenceCardSpec {
  slug: ReferenceCardSlug;
  title: string;
  description: string;
  shopName: string;
  bgColor: string;
  textColor: string;
  accentColor: string;
  logoText: string;
  logoUrl?: string;
  topRightLabel: string;
  topRightValue: string;
  footerLeftLabel: string;
  footerLeftValue: string;
  footerMidLabel: string;
  footerMidValue: string;
  memberName: string;
  goodFor?: string;
  bullets?: string[];
  challengeDaysTotal?: number;
  totalStamps?: number;
  filledStamps?: number;
  stampIcon?: 'heart' | 'star' | 'coffee' | 'scissors' | 'sparkles' | 'check';
  spinPrizes?: SpinWheelSlice[];
  levelTiers?: Array<{ name: string; color?: string }>;
  pointsPreviewText?: string;
  prepaidPreviewText?: string;
  membershipPreviewText?: string;
  couponSubtitle?: string;
}

export const REFERENCE_NINE_CARDS: ReferenceCardSpec[] = [
  {
    slug: 'stamp',
    title: 'Stamps',
    description: 'A stamp each visit. A full card earns the reward.',
    shopName: 'Your business',
    bgColor: '#111318',
    textColor: '#F8FAFC',
    accentColor: '#B8F000',
    logoText: 'YB',
    topRightLabel: 'STAMPS',
    topRightValue: '3/8',
    footerLeftLabel: 'REWARD',
    footerLeftValue: '20% off a visit',
    footerMidLabel: 'TO GO',
    footerMidValue: '5 to go',
    memberName: 'Ana R.',
    goodFor: 'Cafés, bakeries, barbers, salons',
    bullets: [
      'Configurable stamp count from 4 to 15',
      'Optional gift at the halfway mark',
      'Resets automatically when redeemed',
    ],
  },
  {
    slug: 'challenge',
    title: 'Challenge',
    description: 'Come in every day for a set number of days. The last day earns the reward.',
    shopName: 'Your business',
    bgColor: '#F3F1EA',
    textColor: '#111111',
    accentColor: '#D62828',
    logoText: 'Y',
    topRightLabel: 'DAY',
    topRightValue: '12 of 30',
    footerLeftLabel: 'TODAY',
    footerLeftValue: 'Counts at 7:05 am',
    footerMidLabel: 'TO GO',
    footerMidValue: '18 days',
    memberName: 'Ana R.',
    challengeDaysTotal: 30,
    goodFor: 'Gyms, yoga & pilates studios, morning coffee clubs',
    bullets: [
      'Daily streak calendar right on the pass',
      'Set exact streak length (7, 14, or 30 days)',
      'Unlocks finale reward on completion',
    ],
  },
  {
    slug: 'spin_to_win',
    title: 'Spin to win',
    description: 'A stamp each visit. A full card spins a wheel for one of your prizes.',
    shopName: 'Your business',
    bgColor: '#3B2F63',
    textColor: '#F8FAFC',
    accentColor: '#F59E0B',
    logoText: 'CN',
    topRightLabel: 'SPINS',
    topRightValue: '1 ready',
    footerLeftLabel: 'WHEEL',
    footerLeftValue: '6 prizes loaded',
    footerMidLabel: 'STATUS',
    footerMidValue: 'Tap to spin',
    memberName: 'Ana R.',
    goodFor: 'Dessert shops, boutiques, pop-ups',
    bullets: [
      'Weighted prize probabilities & stock limits',
      'Server-selected outcome prevents cheating',
      'Instant prize code issued on pass',
    ],
  },
  {
    slug: 'points',
    title: 'Points',
    description: 'Points for what they spend, towards rewards you choose.',
    shopName: 'Your business',
    bgColor: '#1E293B',
    textColor: '#F8FAFC',
    accentColor: '#06B6D4',
    logoText: 'CB',
    topRightLabel: 'POINTS',
    topRightValue: '1,400',
    footerLeftLabel: 'NEXT REWARD',
    footerLeftValue: '2,000 pts',
    footerMidLabel: 'VALUE',
    footerMidValue: '10 pts / ₹1',
    memberName: 'Ana R.',
    goodFor: 'Restaurants, pet groomers, multi-service shops',
    bullets: [
      'Earn per visit and/or per ₹1 spent',
      'Multiple reward thresholds on one card',
      'Optional point expiry rules',
    ],
  },
  {
    slug: 'levels',
    title: 'Levels',
    description: 'Levels by visits, each with its own perk.',
    shopName: 'Your business',
    bgColor: '#18181B',
    textColor: '#F8FAFC',
    accentColor: '#EAB308',
    logoText: 'FC',
    topRightLabel: 'LEVEL',
    topRightValue: 'Gold VIP',
    footerLeftLabel: 'PERK',
    footerLeftValue: '15% off + priority',
    footerMidLabel: 'VISITS',
    footerMidValue: '18 total',
    memberName: 'Ana R.',
    goodFor: 'Specialty retail, fitness clubs, cocktail bars',
    bullets: [
      'Automatic upgrades at visit milestones',
      'Tier-specific perks shown on lock screen',
      'Never downgrades unless enabled',
    ],
  },
  {
    slug: 'prepaid',
    title: 'Prepaid',
    description: 'They top up a balance and pay with it on later visits.',
    shopName: 'Your business',
    bgColor: '#0F172A',
    textColor: '#F8FAFC',
    accentColor: '#22C55E',
    logoText: 'CG',
    topRightLabel: 'BALANCE',
    topRightValue: '₹450.00',
    footerLeftLabel: 'TOP-UP BONUS',
    footerLeftValue: '+10% extra',
    footerMidLabel: 'LAST USE',
    footerMidValue: '-₹45.00',
    memberName: 'Ana R.',
    goodFor: 'Lunch spots, coffee bars, express salons',
    bullets: [
      'Add store credit with configurable bonus %',
      'One-scan checkout deductions',
      'Complete top-up & refund ledger',
    ],
  },
  {
    slug: 'membership',
    title: 'Membership',
    description: 'A set number of visits every month or week.',
    shopName: 'Your business',
    bgColor: '#311042',
    textColor: '#F8FAFC',
    accentColor: '#C084FC',
    logoText: 'LN',
    topRightLabel: 'THIS MONTH',
    topRightValue: '6 of 8 left',
    footerLeftLabel: 'PLAN',
    footerLeftValue: 'Studio Club',
    footerMidLabel: 'RENEWS',
    footerMidValue: '1 Feb',
    memberName: 'Ana R.',
    goodFor: 'Blowout bars, gyms, car washes, coworking',
    bullets: [
      'Weekly or monthly visit allowances',
      'Optional unused visit rollover',
      'Auto-renewal & active status badge',
    ],
  },
  {
    slug: 'visit_pack',
    title: 'Visit pack',
    description: 'A pack of visits sold upfront, such as 10 classes.',
    shopName: 'Your business',
    bgColor: '#FCE7F3',
    textColor: '#111827',
    accentColor: '#DB2777',
    logoText: 'IR',
    topRightLabel: 'VISITS LEFT',
    topRightValue: '7/10',
    footerLeftLabel: 'PACK',
    footerLeftValue: '10 visit pack',
    footerMidLabel: 'VALID UNTIL',
    footerMidValue: '22 May',
    memberName: 'Ana R.',
    goodFor: 'Pilates, doggy daycare, barber bundles',
    bullets: [
      'Prepaid bundles of 5, 10, or 20 visits',
      'Clear remaining-visit circles & expiry date',
      'One-tap reload when pack runs out',
    ],
  },
  {
    slug: 'coupon',
    title: 'Coupon',
    description: 'One offer, used once, such as 20% off a first order.',
    shopName: 'Your business',
    bgColor: '#E5EFE6',
    textColor: '#111827',
    accentColor: '#15803D',
    logoText: 'RS',
    topRightLabel: 'COUPON',
    topRightValue: 'Ready',
    footerLeftLabel: 'OFFER',
    footerLeftValue: '20% off your next visit',
    footerMidLabel: 'VALID UNTIL',
    footerMidValue: '6 Jan',
    memberName: 'Ana R.',
    goodFor: 'Grand openings, local flyers, win-back offers',
    bullets: [
      'Single-use voucher locked after scan',
      'Configurable expiration window',
      'Zero coupon-code sharing abuse',
    ],
  },
];

const WEEKDAYS = ['F', 'S', 'S', 'M', 'T', 'W', 'T'];

export function WalletPassShowcaseCard({
  spec,
  size = 'md',
  className,
}: {
  spec: ReferenceCardSpec;
  size?: 'md' | 'lg';
  className?: string;
}) {
  const [qrUrl, setQrUrl] = useState('');
  const isLg = size === 'lg';

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(`https://loyora.local/pass/${spec.slug}/Q7K2ZD`, {
      width: 180,
      margin: 1,
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then((u) => {
        if (active) setQrUrl(u);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [spec.slug]);

  const accentText =
    spec.accentColor.toUpperCase() === '#B8F000' ||
    spec.accentColor.toUpperCase() === '#F4A9CB' ||
    spec.accentColor.toUpperCase() === '#F5B841'
      ? '#111111'
      : '#FFFFFF';
  const daysTotal = spec.challengeDaysTotal ?? 22;
  const totalStamps = spec.totalStamps ?? 8;
  const filledStamps = Math.min(totalStamps - 1, spec.filledStamps ?? 3);

  function renderScallopedSealIcon() {
    const strokeColor = accentText;
    if (spec.stampIcon === 'heart') {
      return (
        <path
          d="M12 19.2c-.3 0-.6-.1-.8-.3C7.2 15.4 4.8 13.1 4.8 10.1c0-2.2 1.7-3.9 3.8-3.9 1.3 0 2.5.6 3.4 1.7.9-1.1 2.1-1.7 3.4-1.7 2.1 0 3.8 1.7 3.8 3.9 0 3-2.4 5.3-6.4 8.8-.2.2-.5.3-.8.3Z"
          fill={strokeColor}
        />
      );
    }
    if (spec.stampIcon === 'coffee') {
      return (
        <path
          d="M5 9h10v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9Zm10 1h1.5a2 2 0 1 1 0 4H15"
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }
    if (spec.stampIcon === 'scissors') {
      return (
        <>
          <circle cx="7.5" cy="8.5" r="2.2" fill="none" stroke={strokeColor} strokeWidth="1.9" />
          <circle cx="7.5" cy="15.5" r="2.2" fill="none" stroke={strokeColor} strokeWidth="1.9" />
          <path d="M18 7 9.4 14M9.4 10 18 17" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
        </>
      );
    }
    if (spec.stampIcon === 'sparkles') {
      return (
        <path
          d="M12 4.5 13.9 10l5.6 2-5.6 2L12 19.5 10.1 14 4.5 12l5.6-2L12 4.5Z"
          fill={strokeColor}
        />
      );
    }
    return (
      <path
        d="M12 4.8 14.1 9.1l4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7L12 4.8Z"
        fill={strokeColor}
      />
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col justify-between overflow-hidden rounded-[24px] shadow-[0_24px_54px_rgba(17,17,17,0.16)] transition-colors duration-300 select-none',
        isLg ? 'w-[min(340px,86vw)] sm:w-[376px] p-5 sm:p-6' : 'w-[278px] p-4',
        className,
      )}
      style={{
        backgroundColor: spec.bgColor,
        color: spec.textColor,
        fontFamily: "'Bricolage Grotesque', 'Inter', system-ui, sans-serif",
      }}
    >
      {/* Top Header Row matching reference seal + shop name + DAY / STAMPS */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {spec.logoUrl ? (
            <img
              src={spec.logoUrl}
              alt={spec.shopName}
              className={cn(
                'shrink-0 rounded-full object-cover ring-1 ring-black/15',
                isLg ? 'h-10 w-10' : 'h-8 w-8',
              )}
            />
          ) : (
            <div
              className={cn(
                'relative flex shrink-0 items-center justify-center font-extrabold',
                isLg ? 'h-10 w-10 text-[10px]' : 'h-8 w-8 text-[9px]',
              )}
              style={{ color: accentText }}
            >
              <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-xs">
                <path
                  d="M55.28 3.10A6.06 6.06 0 0 1 65.59 5.45A6.06 6.06 0 0 1 75.11 10.03A6.06 6.06 0 0 1 83.38 16.62A6.06 6.06 0 0 1 89.97 24.89A6.06 6.06 0 0 1 94.55 34.41A6.06 6.06 0 0 1 96.90 44.72A6.06 6.06 0 0 1 96.90 55.28A6.06 6.06 0 0 1 94.55 65.59A6.06 6.06 0 0 1 89.97 75.11A6.06 6.06 0 0 1 83.38 83.38A6.06 6.06 0 0 1 75.11 89.97A6.06 6.06 0 0 1 65.59 94.55A6.06 6.06 0 0 1 55.28 96.90A6.06 6.06 0 0 1 44.72 96.90A6.06 6.06 0 0 1 34.41 94.55A6.06 6.06 0 0 1 24.89 89.97A6.06 6.06 0 0 1 16.62 83.38A6.06 6.06 0 0 1 10.03 75.11A6.06 6.06 0 0 1 5.45 65.59A6.06 6.06 0 0 1 3.10 55.28A6.06 6.06 0 0 1 3.10 44.72A6.06 6.06 0 0 1 5.45 34.41A6.06 6.06 0 0 1 10.03 24.89A6.06 6.06 0 0 1 16.62 16.62A6.06 6.06 0 0 1 24.89 10.03A6.06 6.06 0 0 1 34.41 5.45A6.06 6.06 0 0 1 44.72 3.10A6.06 6.06 0 0 1 55.28 3.10Z"
                  fill={spec.accentColor}
                />
                <circle
                  cx="50"
                  cy="50"
                  r="36"
                  fill="none"
                  stroke={accentText}
                  strokeOpacity="0.45"
                  strokeWidth="2.5"
                />
              </svg>
              <span className="absolute">{spec.logoText.slice(0, 2)}</span>
            </div>
          )}
          <span className={cn('truncate font-semibold', isLg ? 'text-[17px]' : 'text-[13px]')}>
            {spec.shopName}
          </span>
        </div>

        <div className="text-right leading-tight">
          <p
            className={cn('font-bold uppercase tracking-wider', isLg ? 'text-[10px]' : 'text-[9px]')}
            style={{ color: spec.accentColor }}
          >
            {spec.topRightLabel}
          </p>
          <p className={cn('font-bold', isLg ? 'text-[22px]' : 'text-[14px]')}>
            {spec.topRightValue}
          </p>
        </div>
      </div>

      {/* Middle body per card type — fixed height so card size never jumps across business types */}
      <div className={cn('flex flex-col justify-center', isLg ? 'my-5 h-[156px]' : 'my-4 h-[116px]')}>
        {(spec.slug === 'stamp' || spec.slug === 'visit_pack') && (
          <div
            className={cn(
              'relative flex h-full items-center overflow-hidden transition-colors duration-300',
              isLg ? '-mx-5 px-5 sm:-mx-6 sm:px-6' : '-mx-4 px-4',
            )}
            style={{
              backgroundColor: 'rgba(0,0,0,0.16)',
            }}
          >
            {/* Subtle horizontal wavy contour lines matching reference card band */}
            <svg
              aria-hidden="true"
              viewBox="0 0 400 120"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-15"
            >
              {[14, 34, 54, 74, 94, 112].map((y, rowIdx) => (
                <path
                  key={y}
                  d={`M0 ${y} Q 100 ${y + (rowIdx % 2 === 0 ? -8 : 8)}, 200 ${y} T 400 ${y}`}
                  fill="none"
                  stroke={spec.textColor}
                  strokeWidth="1.2"
                />
              ))}
            </svg>

            <div
              className={cn(
                'relative grid w-full items-center',
                isLg ? 'gap-2.5' : 'gap-2',
              )}
              style={{
                gridTemplateColumns: `repeat(${
                  totalStamps <= 6
                    ? totalStamps
                    : totalStamps <= 10 || totalStamps >= 13
                      ? 5
                      : Math.ceil(totalStamps / 2)
                }, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: totalStamps }).map((_, idx) => {
                const filled =
                  spec.slug === 'visit_pack' ? idx < Math.min(4, totalStamps - 1) : idx < filledStamps;
                const isGift = spec.slug === 'stamp' && idx === totalStamps - 1;

                if (filled) {
                  return (
                    <div
                      key={idx}
                      className="relative flex aspect-square items-center justify-center transition-transform duration-300"
                    >
                      <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-sm">
                        <path
                          d="M55.28 3.10A6.06 6.06 0 0 1 65.59 5.45A6.06 6.06 0 0 1 75.11 10.03A6.06 6.06 0 0 1 83.38 16.62A6.06 6.06 0 0 1 89.97 24.89A6.06 6.06 0 0 1 94.55 34.41A6.06 6.06 0 0 1 96.90 44.72A6.06 6.06 0 0 1 96.90 55.28A6.06 6.06 0 0 1 94.55 65.59A6.06 6.06 0 0 1 89.97 75.11A6.06 6.06 0 0 1 83.38 83.38A6.06 6.06 0 0 1 75.11 89.97A6.06 6.06 0 0 1 65.59 94.55A6.06 6.06 0 0 1 55.28 96.90A6.06 6.06 0 0 1 44.72 96.90A6.06 6.06 0 0 1 34.41 94.55A6.06 6.06 0 0 1 24.89 89.97A6.06 6.06 0 0 1 16.62 83.38A6.06 6.06 0 0 1 10.03 75.11A6.06 6.06 0 0 1 5.45 65.59A6.06 6.06 0 0 1 3.10 55.28A6.06 6.06 0 0 1 3.10 44.72A6.06 6.06 0 0 1 5.45 34.41A6.06 6.06 0 0 1 10.03 24.89A6.06 6.06 0 0 1 16.62 16.62A6.06 6.06 0 0 1 24.89 10.03A6.06 6.06 0 0 1 34.41 5.45A6.06 6.06 0 0 1 44.72 3.10A6.06 6.06 0 0 1 55.28 3.10Z"
                          fill={spec.accentColor}
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="38"
                          fill="none"
                          stroke={accentText}
                          strokeOpacity="0.4"
                          strokeWidth="2.4"
                        />
                      </svg>
                      <svg
                        viewBox="0 0 24 24"
                        className="pointer-events-none absolute h-[44%] w-[44%]"
                      >
                        {renderScallopedSealIcon()}
                      </svg>
                    </div>
                  );
                }

                return (
                  <div
                    key={idx}
                    className="flex aspect-square items-center justify-center rounded-full border-[1.5px] border-dashed text-[13px] font-bold transition-colors duration-300"
                    style={{
                      backgroundColor: isGift ? 'rgba(255,255,255,0.12)' : 'transparent',
                      borderColor: isGift ? spec.textColor : 'rgba(180,180,180,0.45)',
                      color: spec.textColor,
                    }}
                  >
                    {isGift ? <Gift className="h-[46%] w-[46%]" /> : idx + 1}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {spec.slug === 'challenge' && (
          <div className="flex items-start justify-between gap-3">
            <div>
              <p
                className="text-[9px] font-bold uppercase tracking-wider"
                style={{ color: spec.accentColor }}
              >
                STREAK
              </p>
              <p className="mt-0.5 text-[28px] font-bold leading-none">
                12 <span className="text-xs font-medium opacity-70">days</span>
              </p>
              <p className="mt-2 text-[9.5px] leading-snug opacity-75">
                Today counts at 7:05 am.
                <br />
                {Math.max(1, daysTotal - 12)} days to the reward.
              </p>
            </div>

            <div>
              <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[7px] font-bold opacity-55">
                {WEEKDAYS.map((d, i) => (
                  <span key={i}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: Math.min(28, daysTotal) }).map((_, i) => {
                  const isFilled = i < 11;
                  const isToday = i === 11;
                  const isGift = i === Math.min(28, daysTotal) - 1;
                  return (
                    <span
                      key={i}
                      className="flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border text-[7px]"
                      style={{
                        backgroundColor: isFilled
                          ? spec.accentColor
                          : isToday
                            ? `${spec.accentColor}44`
                            : 'transparent',
                        borderColor:
                          isFilled || isToday || isGift
                            ? spec.accentColor
                            : 'rgba(128,128,128,0.35)',
                        color: isFilled ? accentText : spec.accentColor,
                      }}
                    >
                      {isGift && <Gift className="h-2.5 w-2.5" />}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {spec.slug === 'spin_to_win' && (
          <div className="flex h-full flex-col justify-center gap-2.5">
            <div
              className="grid gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${Math.min(5, Math.max(2, spec.totalStamps ?? 5))}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: Math.min(10, Math.max(2, spec.totalStamps ?? 5)) }).map(
                (_, idx, arr) => {
                  const isFilled = idx < Math.min(arr.length - 1, spec.filledStamps ?? 2);
                  const isWheelSlot = idx === arr.length - 1;
                  return (
                    <div
                      key={idx}
                      className="flex aspect-square items-center justify-center rounded-full border-[1.5px] text-[11px] font-bold"
                      style={{
                        backgroundColor: isFilled
                          ? spec.accentColor
                          : isWheelSlot
                            ? 'rgba(255,255,255,0.14)'
                            : 'transparent',
                        borderStyle: isFilled ? 'solid' : 'dashed',
                        borderColor:
                          isFilled || isWheelSlot ? spec.accentColor : 'rgba(255,255,255,0.35)',
                        color: isFilled ? accentText : spec.textColor,
                      }}
                    >
                      {isWheelSlot ? <Sparkles className="h-[46%] w-[46%]" /> : idx + 1}
                    </div>
                  );
                },
              )}
            </div>
            <div className="flex items-center justify-between gap-2 text-[10.5px] opacity-90">
              <div className="flex items-center gap-2">
                <SpinWheel
                  prizes={
                    spec.spinPrizes && spec.spinPrizes.length >= 2
                      ? spec.spinPrizes
                      : [
                          { id: 'd1', label: 'Free Drink', color: spec.accentColor },
                          { id: 'd2', label: '10% Off', color: '#1C1C1A' },
                          { id: 'd3', label: 'Free Pastry', color: '#B8F000' },
                          { id: 'd4', label: 'Try Again', color: '#8B5CF6' },
                          { id: 'd5', label: '15% Off', color: '#06B6D4' },
                          { id: 'd6', label: 'Bonus Stamp', color: '#EC4899' },
                        ]
                  }
                  size="xs"
                  showPointer={false}
                  className="!h-7 !w-7 [&>div]:!h-7 [&>div]:!w-7"
                />
                <span className="truncate font-semibold">Fill stamps to spin</span>
              </div>
              <span className="shrink-0 opacity-75">
                {spec.spinPrizes?.length ?? 6} prizes
              </span>
            </div>
          </div>
        )}

        {spec.slug === 'points' && (
          <div className="space-y-2">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-65">
              REWARDS BALANCE
            </p>
            <p className="text-3xl font-extrabold tracking-tight">
              {spec.pointsPreviewText ?? '1,400 pts'}
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full"
                style={{ width: '70%', backgroundColor: spec.accentColor }}
              />
            </div>
          </div>
        )}

        {spec.slug === 'levels' && (
          <div className="space-y-2">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-65">
              MEMBERSHIP TIER
            </p>
            <p className="text-2xl font-extrabold">
              {spec.levelTiers && spec.levelTiers.length > 0
                ? spec.levelTiers[spec.levelTiers.length - 1].name
                : 'Gold Regular'}
            </p>
            <div className="flex gap-1.5">
              {(spec.levelTiers && spec.levelTiers.length > 0
                ? spec.levelTiers.slice(0, 4).map((t) => t.name)
                : ['Member', 'Silver', 'Gold']
              ).map((t, i, arr) => (
                <span
                  key={`${t}-${i}`}
                  className="flex-1 truncate rounded-md px-1 py-1 text-center text-[10px] font-semibold"
                  style={{
                    backgroundColor:
                      i === arr.length - 1 ? spec.accentColor : 'rgba(255,255,255,0.1)',
                    color: i === arr.length - 1 ? '#111827' : spec.textColor,
                  }}
                >
                  {t}
                </span>
              ))}
            </div>
          </div>
        )}

        {spec.slug === 'prepaid' && (
          <div className="space-y-1">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-65">
              STORED VALUE
            </p>
            <p className="text-3xl font-extrabold">{spec.prepaidPreviewText ?? '₹450.00'}</p>
            <p className="text-[11px] opacity-75">Tap at register to pay</p>
          </div>
        )}

        {spec.slug === 'membership' && (
          <div className="space-y-1.5">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-65">
              ALLOWANCE
            </p>
            <p className="text-2xl font-extrabold">
              {spec.membershipPreviewText ?? '6 of 8 visits left'}
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full"
                style={{ width: '75%', backgroundColor: spec.accentColor }}
              />
            </div>
          </div>
        )}

        {spec.slug === 'coupon' && (
          <div className="space-y-1">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-60">
              YOUR COUPON
            </p>
            <p className="text-xl font-extrabold leading-tight">{spec.footerLeftValue}</p>
            <p className="text-[10px] opacity-70">
              {spec.couponSubtitle ?? 'Show this card at checkout'}
            </p>
          </div>
        )}
      </div>

      {/* Metadata strip */}
      <div className={cn('mb-5 grid grid-cols-3 gap-2', isLg ? 'text-[12.5px]' : 'text-[11px]')}>
        <div>
          <p
            className={cn('font-bold uppercase tracking-wider', isLg ? 'text-[9px]' : 'text-[8px]')}
            style={{ color: spec.accentColor }}
          >
            {spec.footerLeftLabel}
          </p>
          <p className="truncate font-medium">{spec.footerLeftValue}</p>
        </div>
        <div>
          <p
            className={cn('font-bold uppercase tracking-wider', isLg ? 'text-[9px]' : 'text-[8px]')}
            style={{ color: spec.accentColor }}
          >
            {spec.footerMidLabel}
          </p>
          <p className="truncate font-medium">{spec.footerMidValue}</p>
        </div>
        <div className="text-right">
          <p
            className={cn('font-bold uppercase tracking-wider', isLg ? 'text-[9px]' : 'text-[8px]')}
            style={{ color: spec.accentColor }}
          >
            MEMBER
          </p>
          <p className="truncate font-medium">{spec.memberName}</p>
        </div>
      </div>

      {/* White QR Block */}
      <div
        className={cn(
          'mx-auto rounded-2xl bg-white p-2.5 text-center text-[#111111] shadow-sm',
          isLg ? 'w-[162px]' : 'w-[112px]',
        )}
      >
        {qrUrl ? (
          <img
            src={qrUrl}
            alt="Pass QR"
            className={cn('mx-auto', isLg ? 'h-[132px] w-[132px]' : 'h-20 w-20')}
          />
        ) : (
          <div className={cn('bg-slate-100', isLg ? 'h-[132px] w-[132px]' : 'h-20 w-20')} />
        )}
        <p className={cn('mt-1 font-mono font-semibold tracking-wider text-slate-600', isLg ? 'text-[10.5px]' : 'text-[9px]')}>
          Q7K2ZD
        </p>
      </div>
    </div>
  );
}
