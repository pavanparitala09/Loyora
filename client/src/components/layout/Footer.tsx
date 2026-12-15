import { Link } from 'react-router-dom';
import { CloverLogo } from '@/components/marketing/CloverLogo';

export function Footer() {
  return (
    <footer className="overflow-hidden border-t border-[#E3E3DD] bg-white pt-16 text-[#111111]">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          {/* Column 1: Brand */}
          <div className="space-y-4 md:col-span-5">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <CloverLogo leafColor="#111111" accentColor="#B8F000" />
              <span className="font-sans text-[17px] font-bold tracking-tight lowercase">
                fourth visit
              </span>
            </Link>
            <p className="max-w-[300px] text-sm leading-relaxed text-[#5F5F59]">
              The stamp card that lives in Apple Wallet and Google Wallet, made for the shops
              people walk past every day.
            </p>
          </div>

          {/* Columns 2-4 */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div className="space-y-3">
              <h4 className="mk-eyebrow">Product</h4>
              <ul className="space-y-2.5 text-sm text-[#5F5F59]">
                <li><a href="/#how" className="hover:text-[#111111]">How it works</a></li>
                <li><a href="/#design" className="hover:text-[#111111]">Make your card</a></li>
                <li><Link to="/cards" className="hover:text-[#111111]">Card types</Link></li>
                <li><a href="/#pricing" className="hover:text-[#111111]">Pricing</a></li>
                <li><a href="/#faq" className="hover:text-[#111111]">FAQ</a></li>
                <li><Link to="/features" className="hover:text-[#111111]">All features</Link></li>
                <li><Link to="/guide" className="hover:text-[#111111]">How-to guides</Link></li>
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="mk-eyebrow">Account</h4>
              <ul className="space-y-2.5 text-sm text-[#5F5F59]">
                <li><Link to="/signup" className="hover:text-[#111111]">Start free</Link></li>
                <li><Link to="/login" className="hover:text-[#111111]">Sign in</Link></li>
                <li><Link to="/pricing" className="hover:text-[#111111]">Pricing</Link></li>
              </ul>
            </div>

            <div className="col-span-2 space-y-3 sm:col-span-1">
              <h4 className="mk-eyebrow">Made for</h4>
              <ul className="space-y-2.5 text-sm text-[#5F5F59]">
                <li>Cafés and coffee bars</li>
                <li>Barbers and salons</li>
                <li>Bakeries and delis</li>
                <li>Nail, lash and brow studios</li>
                <li>Gyms and studios</li>
                <li>Any shop with regulars</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Middle hairline legal bar */}
        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-[#E3E3DD] py-6 text-xs text-[#5F5F59] lg:flex-row lg:items-center">
          <p>© {new Date().getFullYear()} Fourth Visit. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link to="/terms" className="hover:text-[#111111]">Terms</Link>
            <Link to="/privacy" className="hover:text-[#111111]">Privacy</Link>
            <Link to="/refunds" className="hover:text-[#111111]">Refunds</Link>
            <Link to="/support" className="hover:text-[#111111]">Support</Link>
            <a href="mailto:hello@fourthvisit.com" className="hover:text-[#111111]">
              hello@fourthvisit.com
            </a>
          </div>
          <p>Demo shops shown on this page are fictional.</p>
        </div>

        {/* Bottom oversized cropped wordmark matching reference */}
        <div
          aria-hidden="true"
          className="relative mt-4 flex select-none items-end gap-4 overflow-hidden pt-2 leading-none"
        >
          <CloverLogo
            className="mb-[-18px] h-[110px] w-[106px] sm:mb-[-28px] sm:h-[180px] sm:w-[174px]"
            leafColor="#111111"
            accentColor="#B8F000"
          />
          <div className="mk-display mb-[-16px] text-[15vw] font-black tracking-[-0.02em] text-[#111111] sm:mb-[-24px] lg:text-[185px]">
            <div>FOURTH</div>
            <div>VISIT</div>
          </div>
        </div>
      </div>
    </footer>
  );
}
