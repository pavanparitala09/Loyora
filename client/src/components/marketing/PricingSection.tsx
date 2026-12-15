import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

const STARTER_FEATURES = [
  'Your first 100 stamps',
  'Unlimited customers',
  'No card needed, no time limit',
  'Apple Wallet and Google Wallet',
  'All nine card types',
  'Your logo, colors and photo',
  'A login for every staff member',
  'A lock screen note on each stamp',
  'Win-back and birthday rewards',
  'Campaigns with quiet hours',
  'Counter poster and table tent',
  'Visits and returns, week by week',
];

function formatCountdown(seconds: number) {
  const hrs = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const mins = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export function PricingSection({ id = 'pricing' }: { id?: string }) {
  const [billing, setBilling] = useState<'month' | 'year'>('month');
  const [secondsLeft, setSecondsLeft] = useState(11 * 3600 + 33 * 60 + 18);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 1 ? s - 1 : 12 * 3600));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section
      id={id}
      aria-labelledby="pricing-title"
      className="scroll-mt-28 bg-white py-24"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="text-center">
          <p className="mk-eyebrow">Pricing</p>
          <h2
            id="pricing-title"
            className="mk-display mt-2 text-[48px] text-[#111111] sm:text-[72px]"
          >
            <div className="mk-black">START FREE.</div>
            <div className="mk-thin">EVERY FEATURE INCLUDED.</div>
          </h2>

          {/* Monthly / Yearly pill radio toggle */}
          <div
            role="radiogroup"
            aria-label="Billing interval"
            className="mt-8 inline-flex items-center rounded-full border border-[#E3E3DD] bg-[#F1F1ED] p-1"
          >
            <label
              className={`cursor-pointer rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
                billing === 'month'
                  ? 'bg-[#111111] text-white'
                  : 'text-[#5F5F59] hover:text-[#111111]'
              }`}
            >
              <input
                type="radio"
                name="billing-cycle"
                value="month"
                checked={billing === 'month'}
                onChange={() => setBilling('month')}
                className="sr-only"
              />
              Monthly
            </label>
            <label
              className={`cursor-pointer rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
                billing === 'year'
                  ? 'bg-[#111111] text-white'
                  : 'text-[#5F5F59] hover:text-[#111111]'
              }`}
            >
              <input
                type="radio"
                name="billing-cycle"
                value="year"
                checked={billing === 'year'}
                onChange={() => setBilling('year')}
                className="sr-only"
              />
              Yearly{' '}
              <span
                className={`ml-1 text-xs font-bold ${
                  billing === 'year' ? 'text-[#B8F000]' : 'text-[#5F5F59]'
                }`}
              >
                Save 16%
              </span>
            </label>
          </div>
        </div>

        {/* Asymmetric 3-column grid: Starter (col-span-2) + Unlimited (col-span-1) */}
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {/* Starter Card (Reference #B8F000 Lime, 2 cols on lg) */}
          <div className="flex flex-col justify-between rounded-[24px] bg-[#B8F000] p-8 text-[#111111] sm:p-9 lg:col-span-2">
            <div>
              <h3 className="text-[20px] font-bold">Starter</h3>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="mk-display text-[68px] font-black leading-none">$0</span>
                <span className="text-base font-medium text-[#111111]/85">to start</span>
              </div>

              <ul className="mt-8 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {STARTER_FEATURES.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[15px] text-[#111111]">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[#B8F000]">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-9">
              <Link
                to="/signup"
                className="mk-btn inline-flex h-[54px] items-center justify-center gap-2 rounded-xl bg-[#111111] px-6 text-base font-bold text-white hover:bg-[#2B2B2B]"
              >
                Start free
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Unlimited Card (#1C1C1A dark ink card, 1 col) */}
          <div className="flex flex-col justify-between rounded-[24px] bg-[#1C1C1A] p-8 text-white sm:p-9">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[20px] font-bold">Unlimited</h3>
                <span className="rounded-full bg-[#B8F000] px-3 py-1 text-xs font-bold text-[#111111]">
                  {billing === 'month' ? '72% off' : 'Save $58'}
                </span>
              </div>

              {billing === 'month' ? (
                <div className="mt-4">
                  <p className="text-sm font-semibold text-white/55 line-through">$29</p>
                  <div className="flex items-baseline gap-2">
                    <span className="mk-display text-[68px] font-black leading-none text-white">
                      $8
                    </span>
                    <span className="text-sm text-white/75">a month</span>
                  </div>
                  <p className="mt-1 text-xs text-white/70">For the first year, then $29/mo</p>

                  <div className="mt-4 inline-flex items-center gap-2 text-xs text-white/80">
                    <span>Today’s offer ends in</span>
                    <span className="rounded-full bg-[#B8F000] px-2.5 py-0.5 font-mono font-bold text-[#111111]">
                      {formatCountdown(secondsLeft)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-4">
                  <div className="flex items-baseline gap-2">
                    <span className="mk-display text-[68px] font-black leading-none text-white">
                      $290
                    </span>
                    <span className="text-sm text-white/75">a year</span>
                  </div>
                  <p className="mt-1 text-xs text-white/70">2 months free compared to monthly</p>
                </div>
              )}

              <div className="mt-7 border-t border-white/15 pt-5">
                <p className="text-xs font-bold uppercase tracking-wider text-white/60">
                  Everything in Starter, plus
                </p>
                <ul className="mt-4 space-y-3 text-[15px]">
                  {[
                    'Unlimited stamps',
                    'Your card never pauses',
                    billing === 'month'
                      ? 'Each extra location $15 a month'
                      : 'Each extra location $150 a year',
                    'Cancel any time',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#B8F000] text-[#111111]">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-9">
              <Link
                to={`/signup?plan=unlimited&every=${billing}`}
                className="mk-btn mk-btn-primary w-full"
              >
                Get Unlimited
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-[#5F5F59]">
          Prices are configurable in USD. Customer cards are never deleted if a paid plan pauses.
        </p>
      </div>
    </section>
  );
}
