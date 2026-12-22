import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check } from 'lucide-react';
import { apiRequest } from '@/lib/api';

interface PublicPlan {
  id: 'free' | 'three_month' | 'twelve_month';
  name: string;
  priceInr: number;
  maxLoyaltyCards: number | null;
  stampLimit: number | null;
  description: string;
}

export function PricingSection({ id = 'pricing' }: { id?: string }) {
  const { data } = useQuery({
    queryKey: ['public-billing-plans'],
    queryFn: () => apiRequest<{ plans: PublicPlan[] }>('/billing/plans'),
    staleTime: 60_000,
    retry: false,
  });

  const threeMonthPrice =
    data?.plans.find((p) => p.id === 'three_month')?.priceInr ?? 999;
  const twelveMonthPrice =
    data?.plans.find((p) => p.id === 'twelve_month')?.priceInr ?? 2999;
  const freeMaxCards =
    data?.plans.find((p) => p.id === 'free')?.maxLoyaltyCards ?? 1;
  const freeStampLimit =
    data?.plans.find((p) => p.id === 'free')?.stampLimit ?? 100;

  const annualizedThreeMonth = threeMonthPrice * 4;
  const annualSavings = Math.max(0, annualizedThreeMonth - twelveMonthPrice);
  const threeMonthPerMo = Math.round(threeMonthPrice / 3);
  const twelveMonthPerMo = Math.round(twelveMonthPrice / 12);

  const freeFeatures = [
    `${freeMaxCards} loyalty card max`,
    `Up to ${freeStampLimit} cumulative stamps`,
    'Unlimited customers',
    'QR joining page & counter scanner',
    'Basic customer list',
    'No card required',
  ];

  const premiumSharedFeatures = [
    'Unlimited loyalty cards',
    'Unlimited stamps (no cap)',
    'Full customer data, CRM & notes',
    'Analytics dashboards & CSV exports',
    'Events & bonus-stamp QR cards',
    'Custom rewards & voucher codes',
    'Referral program tracking',
    'Staff logins & role permissions',
  ];

  return (
    <section
      id={id}
      aria-labelledby="pricing-title"
      className="scroll-mt-28 bg-white py-16 sm:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="text-center">
          <p className="mk-eyebrow">Pricing</p>
          <h2
            id="pricing-title"
            className="mk-display mt-2 text-[42px] text-[#111111] sm:text-[72px]"
          >
            <div className="mk-black">SIMPLE INR PLANS.</div>
            <div className="mk-thin">START FREE. GO UNLIMITED.</div>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm text-[#5F5F59] sm:text-base">
            Try LOYORA free with your first {freeStampLimit} stamps, then unlock unlimited cards,
            stamps, and analytics with a 3-Month or 12-Month Premium plan.
          </p>
        </div>

        {/* All 3 Plans Visible Side-by-Side — Premium Plans Highlighted */}
        <div className="mt-10 grid items-stretch gap-5 sm:mt-12 lg:grid-cols-3 lg:gap-6">
          {/* 1. Free Plan — Neutral / Subtle (not highlighted) */}
          <div className="flex flex-col justify-between rounded-[24px] border border-[#E3E3DD] bg-[#F1F1ED] p-6 text-[#111111] sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[20px] font-bold">Free Plan</h3>
                <span className="rounded-full border border-[#E3E3DD] bg-white px-3 py-1 text-xs font-semibold text-[#5F5F59]">
                  Starter
                </span>
              </div>

              <div className="mt-4 flex items-baseline gap-2">
                <span className="mk-display text-[56px] font-black leading-none sm:text-[64px]">
                  ₹0
                </span>
                <span className="text-sm font-medium text-[#5F5F59]">to start</span>
              </div>
              <p className="mt-2 text-xs text-[#5F5F59]">
                Ideal for trying LOYORA at your counter with zero commitment.
              </p>

              <ul className="mt-6 space-y-3 border-t border-[#E3E3DD] pt-6">
                {freeFeatures.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[14.5px] text-[#5F5F59]">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[#111111] ring-1 ring-[#E3E3DD]">
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              <Link
                to="/signup"
                className="mk-btn mk-btn-ghost w-full bg-white"
              >
                Start free
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* 2. 3-Month Premium — Highlighted Dark Card */}
          <div className="flex flex-col justify-between rounded-[24px] border-2 border-[#111111] bg-[#1C1C1A] p-6 text-white shadow-xl sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[20px] font-bold">3-Month Premium</h3>
                <span className="rounded-full bg-[#B8F000] px-3 py-1 text-xs font-bold text-[#111111]">
                  Popular
                </span>
              </div>

              <div className="mt-4 flex items-baseline gap-2">
                <span className="mk-display text-[56px] font-black leading-none text-white sm:text-[64px]">
                  ₹{threeMonthPrice.toLocaleString('en-IN')}
                </span>
                <span className="text-sm text-white/75">/ 3 months</span>
              </div>
              <p className="mt-2 text-xs text-white/70">
                Works out to ₹{threeMonthPerMo.toLocaleString('en-IN')}/month · Full access for 3 calendar months
              </p>

              <ul className="mt-6 space-y-3 border-t border-white/15 pt-6">
                {[...premiumSharedFeatures, 'Google Wallet pass integration'].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[14.5px] text-white/95">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#B8F000] text-[#111111]">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              <Link
                to="/signup?plan=three_month"
                className="mk-btn mk-btn-primary w-full"
              >
                Get 3-Month Premium
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* 3. 12-Month Premium — Top Highlighted Lime Card */}
          <div className="flex flex-col justify-between rounded-[24px] border-2 border-[#111111] bg-[#B8F000] p-6 text-[#111111] shadow-2xl sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[20px] font-bold">12-Month Premium</h3>
                <span className="rounded-full bg-[#111111] px-3 py-1 text-xs font-bold text-[#B8F000]">
                  Best Value
                </span>
              </div>

              <div className="mt-4">
                {annualSavings > 0 && (
                  <p className="text-sm font-semibold text-[#111111]/60 line-through">
                    ₹{annualizedThreeMonth.toLocaleString('en-IN')}
                  </p>
                )}
                <div className="flex items-baseline gap-2">
                  <span className="mk-display text-[56px] font-black leading-none text-[#111111] sm:text-[64px]">
                    ₹{twelveMonthPrice.toLocaleString('en-IN')}
                  </span>
                  <span className="text-sm font-medium text-[#111111]/80">/ 12 months</span>
                </div>
                <p className="mt-2 text-xs font-semibold text-[#111111]/80">
                  Just ₹{twelveMonthPerMo.toLocaleString('en-IN')}/month
                  {annualSavings > 0
                    ? ` · Save ₹${annualSavings.toLocaleString('en-IN')}/year`
                    : ''}
                </p>
              </div>

              <ul className="mt-6 space-y-3 border-t border-[#111111]/15 pt-6">
                {[
                  ...premiumSharedFeatures,
                  'Google Wallet pass integration',
                  'Priority support',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[14.5px] font-medium text-[#111111]">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[#B8F000]">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              <Link
                to="/signup?plan=twelve_month"
                className="mk-btn mk-btn-dark w-full"
              >
                Get 12-Month Premium
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-[#5F5F59]">
          All prices are in Indian Rupees (INR / ₹). Customer cards are never deleted if a paid plan expires.
        </p>
      </div>
    </section>
  );
}
