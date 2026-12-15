import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CloverLogo } from './CloverLogo';
import {
  REFERENCE_NINE_CARDS,
  WalletPassShowcaseCard,
} from './WalletPassShowcaseCard';

export function SplitAuthLayout({ children }: { children: ReactNode }) {
  const crumbCard = {
    ...REFERENCE_NINE_CARDS[0],
    shopName: 'Crumb Bakery',
    bgColor: '#F6E7CB',
    textColor: '#111827',
    accentColor: '#C2410C',
    logoText: 'CB',
    footerLeftValue: 'A free pastry',
  };
  const coffeeCard = {
    ...REFERENCE_NINE_CARDS[0],
    shopName: 'Northside Coffee',
    bgColor: '#111111',
    textColor: '#F8FAFC',
    accentColor: '#B8F000',
    logoText: 'NC',
    footerLeftValue: 'A free coffee',
    memberName: 'Sam K.',
  };

  return (
    <div className="mk-root grid min-h-screen bg-[#F1F1ED] text-[#111111] lg:grid-cols-2">
      {/* Left Warm Stone Form Column (matches 327 & 411 screenshots) */}
      <div className="flex flex-col justify-between bg-[#F1F1ED] px-6 py-8 sm:px-12 lg:px-16">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5 text-[#111111]">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111111]">
              <CloverLogo className="h-5 w-5" leafColor="#FFFFFF" accentColor="#B8F000" />
            </span>
            <span className="font-sans text-[17px] font-bold tracking-tight lowercase">
              fourth visit
            </span>
          </Link>
        </div>

        <div className="mx-auto my-10 w-full max-w-[440px]">{children}</div>

        <p className="text-xs text-[#5F5F59]">
          © {new Date().getFullYear()} Fourth Visit. Stamp cards for Apple Wallet and Google Wallet.
        </p>
      </div>

      {/* Right Dark Dotgrid Showcase Column */}
      <div
        className="relative hidden flex-col justify-between overflow-hidden bg-[#111111] p-12 text-white lg:flex"
        style={{
          backgroundImage:
            'radial-gradient(circle at 75% 20%, rgba(184, 240, 0, 0.2), transparent 55%), radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 22px 22px',
        }}
      >
        <div>
          <CloverLogo className="h-9 w-9" leafColor="#FFFFFF" accentColor="#B8F000" />
        </div>

        <div className="relative my-8 flex items-center justify-center">
          <div className="-rotate-6 translate-x-6 translate-y-4">
            <WalletPassShowcaseCard spec={crumbCard} />
          </div>
          <div className="relative z-10 rotate-6 -translate-x-4">
            <WalletPassShowcaseCard spec={coffeeCard} />
          </div>
        </div>

        <div className="max-w-lg">
          <h2 className="font-sans text-3xl font-extrabold leading-tight text-white">
            Most first visits never become a second.{' '}
            <span className="text-[#B8F000]">Yours will.</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/70">
            Your stamp card lives in your customers’ Wallet, stamps in a second, and brings them
            back from their lock screen.
          </p>
        </div>
      </div>
    </div>
  );
}
