import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Gift, Star, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';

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
      'Configurable stamp count from 4 to 16',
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
    footerMidValue: '10 pts / $1',
    memberName: 'Ana R.',
    goodFor: 'Restaurants, pet groomers, multi-service shops',
    bullets: [
      'Earn per visit and/or per dollar spent',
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
    topRightValue: '$45.00',
    footerLeftLabel: 'TOP-UP BONUS',
    footerLeftValue: '+10% extra',
    footerMidLabel: 'LAST USE',
    footerMidValue: '-$4.50',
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
    QRCode.toDataURL(`https://fourthvisit.local/pass/${spec.slug}/Q7K2ZD`, {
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

  const accentText = spec.accentColor.toUpperCase() === '#B8F000' ? '#111111' : '#FFFFFF';
  const daysTotal = spec.challengeDaysTotal ?? 22;

  return (
    <div
      className={cn(
        'flex flex-col justify-between overflow-hidden rounded-[22px] shadow-[0_24px_54px_rgba(17,17,17,0.14)] select-none',
        isLg ? 'w-[318px] p-5' : 'w-[278px] p-4',
        className,
      )}
      style={{
        backgroundColor: spec.bgColor,
        color: spec.textColor,
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      {/* Top Header Row matching reference seal + shop name + DAY / STAMPS */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {spec.logoUrl ? (
            <img
              src={spec.logoUrl}
              alt={spec.shopName}
              className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-black/15"
            />
          ) : (
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed text-[11px] font-extrabold shadow-sm"
              style={{
                backgroundColor: spec.accentColor,
                borderColor: accentText === '#111111' ? 'rgba(17,17,17,0.35)' : 'rgba(255,255,255,0.55)',
                color: accentText,
              }}
            >
              {spec.logoText.slice(0, 1)}
            </div>
          )}
          <span className={cn('truncate font-semibold', isLg ? 'text-[15px]' : 'text-[13px]')}>
            {spec.shopName}
          </span>
        </div>

        <div className="text-right leading-tight">
          <p
            className="text-[9px] font-bold uppercase tracking-wider"
            style={{ color: spec.accentColor }}
          >
            {spec.topRightLabel}
          </p>
          <p className={cn('font-semibold', isLg ? 'text-[18px]' : 'text-[14px]')}>
            {spec.topRightValue}
          </p>
        </div>
      </div>

      {/* Middle body per card type */}
      <div className={cn('flex flex-col justify-center', isLg ? 'my-5 min-h-[126px]' : 'my-4 min-h-[112px]')}>
        {(spec.slug === 'stamp' || spec.slug === 'visit_pack') && (
          <div className="grid grid-cols-4 gap-2.5">
            {Array.from({ length: 8 }).map((_, idx) => {
              const filled = spec.slug === 'visit_pack' ? idx < 4 : idx < 3;
              const isGift = spec.slug === 'stamp' && idx === 7;
              return (
                <div
                  key={idx}
                  className="flex aspect-square items-center justify-center rounded-full border text-[11px] font-bold"
                  style={{
                    backgroundColor: filled ? spec.accentColor : 'rgba(128,128,128,0.16)',
                    borderColor: filled ? spec.accentColor : 'rgba(128,128,128,0.35)',
                    color: filled ? accentText : spec.textColor,
                  }}
                >
                  {isGift ? (
                    <Gift className="h-4 w-4" />
                  ) : filled ? (
                    <Star className="h-4 w-4 fill-current" />
                  ) : (
                    idx + 1
                  )}
                </div>
              );
            })}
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
          <div className="flex items-center justify-center gap-3">
            <div
              className="flex h-20 w-20 items-center justify-center rounded-full border-4 shadow-inner"
              style={{
                borderColor: spec.accentColor,
                background: `conic-gradient(${spec.accentColor} 0 90deg, rgba(255,255,255,0.15) 90deg 180deg, #B8F000 180deg 270deg, rgba(255,255,255,0.22) 270deg 360deg)`,
              }}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#111]">
                <Sparkles className="h-4 w-4" />
              </div>
            </div>
            <div className="text-xs">
              <p className="font-bold">Prize Wheel Ready</p>
              <p className="opacity-75">Free drink · 20% off</p>
            </div>
          </div>
        )}

        {spec.slug === 'points' && (
          <div className="space-y-2">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-65">
              REWARDS BALANCE
            </p>
            <p className="text-3xl font-extrabold tracking-tight">1,400 pts</p>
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
            <p className="text-2xl font-extrabold">Gold Regular</p>
            <div className="flex gap-1.5">
              {['Member', 'Silver', 'Gold'].map((t, i) => (
                <span
                  key={t}
                  className="flex-1 rounded-md py-1 text-center text-[10px] font-semibold"
                  style={{
                    backgroundColor: i === 2 ? spec.accentColor : 'rgba(255,255,255,0.1)',
                    color: i === 2 ? '#111827' : spec.textColor,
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
            <p className="text-3xl font-extrabold">$45.00</p>
            <p className="text-[11px] opacity-75">Tap at register to pay</p>
          </div>
        )}

        {spec.slug === 'membership' && (
          <div className="space-y-1.5">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-65">
              MONTHLY ALLOWANCE
            </p>
            <p className="text-2xl font-extrabold">6 of 8 visits left</p>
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
            <p className="text-xl font-extrabold leading-tight">20% off your next visit</p>
            <p className="text-[10px] opacity-70">Show this card by 6 Jan</p>
          </div>
        )}
      </div>

      {/* Metadata strip */}
      <div className="mb-4 grid grid-cols-3 gap-2 text-[11px]">
        <div>
          <p
            className="text-[8px] font-bold uppercase tracking-wider"
            style={{ color: spec.accentColor }}
          >
            {spec.footerLeftLabel}
          </p>
          <p className="truncate font-medium">{spec.footerLeftValue}</p>
        </div>
        <div>
          <p
            className="text-[8px] font-bold uppercase tracking-wider"
            style={{ color: spec.accentColor }}
          >
            {spec.footerMidLabel}
          </p>
          <p className="truncate font-medium">{spec.footerMidValue}</p>
        </div>
        <div className="text-right">
          <p
            className="text-[8px] font-bold uppercase tracking-wider"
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
          'mx-auto rounded-xl bg-white p-2 text-center text-[#111111] shadow-sm',
          isLg ? 'w-[136px]' : 'w-[112px]',
        )}
      >
        {qrUrl ? (
          <img
            src={qrUrl}
            alt="Pass QR"
            className={cn('mx-auto', isLg ? 'h-[108px] w-[108px]' : 'h-20 w-20')}
          />
        ) : (
          <div className={cn('bg-slate-100', isLg ? 'h-[108px] w-[108px]' : 'h-20 w-20')} />
        )}
        <p className="mt-1 font-mono text-[9px] font-semibold tracking-wider text-slate-600">
          Q7K2ZD
        </p>
      </div>
    </div>
  );
}
