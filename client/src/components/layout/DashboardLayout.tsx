import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { LogOut, QrCode, ScanLine, Store } from 'lucide-react';
import { cn } from '@/lib/cn';
import { CloverLogo } from '@/components/marketing/CloverLogo';

export interface DashboardLayoutProps {
  children: ReactNode;
  businessName?: string;
  userEmail?: string;
  userRole?: string;
  onLogout?: () => void;
}

const CARD_PATHS = ['/dashboard/card', '/dashboard/designer', '/dashboard/programs', '/dashboard/counter-kit'];
const SHOP_PATHS = ['/dashboard/shop', '/dashboard/locations', '/dashboard/staff', '/dashboard/billing', '/dashboard/analytics'];

export function DashboardLayout({
  children,
  businessName = 'My Loyalty Shop',
  userEmail,
  userRole,
  onLogout,
}: DashboardLayoutProps) {
  const { pathname } = useLocation();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const isTodayActive = pathname === '/dashboard';
  const isCustomersActive = pathname.startsWith('/dashboard/customers');
  const isCardActive = CARD_PATHS.some((p) => pathname.startsWith(p));
  const isMessagesActive = pathname.startsWith('/dashboard/campaigns');
  const isShopActive = SHOP_PATHS.some((p) => pathname.startsWith(p));

  const navItems = [
    { to: '/dashboard', label: 'Today', active: isTodayActive },
    { to: '/dashboard/customers', label: 'Customers', active: isCustomersActive },
    { to: '/dashboard/card', label: 'Card', active: isCardActive },
    { to: '/dashboard/campaigns', label: 'Messages', active: isMessagesActive },
    { to: '/dashboard/shop', label: 'Shop', active: isShopActive },
  ];

  return (
    <div
      className="flex min-h-dvh flex-col bg-[#F4F3EE] text-[#111111]"
      style={{ fontFamily: "'Bricolage Grotesque', 'Inter', system-ui, sans-serif" }}
    >
      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 shrink-0 bg-[#F4F3EE]/92 backdrop-blur-md lg:hidden">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <Link to="/dashboard" className="flex min-w-0 items-center gap-2">
            <CloverLogo leafColor="#111111" accentColor="#B8F000" className="h-6 w-6" />
            <span className="truncate text-[16px] font-bold tracking-tight">{businessName}</span>
          </Link>
          <div className="flex items-center gap-1">
            <Link
              to="/dashboard/shop"
              aria-label="Shop settings"
              className={cn(
                'grid size-10 place-items-center rounded-xl transition-colors',
                isShopActive ? 'bg-[#B8F000] text-[#111111]' : 'text-[#5F5F59] hover:bg-white',
              )}
            >
              <Store className="h-5 w-5" />
            </Link>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                className="grid size-10 place-items-center rounded-xl text-[#5F5F59] transition-colors hover:bg-white hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Desktop Top Header */}
      <header className="sticky top-0 z-30 hidden shrink-0 bg-[#F4F3EE]/92 backdrop-blur-md lg:block">
        <div className="mx-auto grid h-[80px] max-w-[1360px] grid-cols-[1fr_auto_1fr] items-center gap-8 px-8">
          <Link to="/dashboard" className="flex min-w-0 items-center gap-2.5">
            <CloverLogo leafColor="#111111" accentColor="#B8F000" className="h-[26px] w-[26px]" />
            <span className="truncate text-[17px] font-extrabold tracking-tight text-[#111111]">
              {businessName}
            </span>
          </Link>

          <nav aria-label="Main" className="flex items-center gap-8">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  'relative inline-flex h-11 items-center text-[16px] transition-colors',
                  item.active
                    ? 'font-extrabold text-[#111111]'
                    : 'font-medium text-[#111111]/60 hover:text-[#111111]',
                )}
              >
                {item.label}
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-1 h-[3px] rounded-full bg-[#111111]"
                  />
                )}
              </NavLink>
            ))}
          </nav>

          <div className="relative flex items-center justify-end gap-2.5">
            <Link
              to="/counter"
              className="inline-flex h-11 items-center gap-2 rounded-[14px] bg-[#B8F000] px-5 text-[15px] font-bold text-[#111111] shadow-xs transition hover:bg-[#C6FB2A] active:scale-[0.98]"
            >
              <QrCode className="h-4 w-4" />
              Stamp a card
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((o) => !o)}
                aria-label="Account menu"
                className="flex h-11 items-center gap-2 rounded-[14px] border border-[#E3E3DD] bg-white px-3 text-xs font-semibold text-[#111111] transition hover:border-[#111111]/30"
              >
                <span className="grid size-6 place-items-center rounded-full bg-[#111111] text-[11px] font-bold text-white uppercase">
                  {(userEmail?.[0] ?? businessName?.[0] ?? 'S').toUpperCase()}
                </span>
                <span className="hidden xl:inline max-w-[110px] truncate">{userRole ?? 'Owner'}</span>
              </button>

              {accountMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setAccountMenuOpen(false)}
                  />
                  <div className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-[#E3E3DD] bg-white p-3 shadow-xl">
                    {userEmail && (
                      <div className="border-b border-[#E3E3DD] px-2 pb-2.5">
                        <p className="truncate text-xs font-bold text-[#111111]">{userEmail}</p>
                        {userRole && (
                          <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#5F5F59]">
                            {userRole}
                          </p>
                        )}
                      </div>
                    )}
                    <div className="mt-2 space-y-1">
                      <Link
                        to="/dashboard/shop"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#111111] hover:bg-[#F4F3EE]"
                      >
                        <Store className="h-3.5 w-3.5" />
                        Shop & Billing Settings
                      </Link>
                      {onLogout && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onLogout();
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Sign Out
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1360px] flex-1 px-3 pb-24 pt-2 sm:px-6 lg:px-8 lg:pb-10 lg:pt-3">
        {children}
      </main>

      {/* Mobile Sticky Bottom Navigation with Centered Lime Stamp Scanner CTA */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E3E3DD] bg-[#F4F3EE]/95 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex h-[72px] max-w-[540px] items-center px-2">
          <div className="flex min-w-0 flex-1">
            <Link
              to="/dashboard"
              className={cn(
                'grid h-12 flex-1 place-items-center text-[13px]',
                isTodayActive ? 'font-extrabold text-[#111111]' : 'font-medium text-[#111111]/60',
              )}
            >
              Today
            </Link>
            <Link
              to="/dashboard/customers"
              className={cn(
                'grid h-12 flex-1 place-items-center text-[13px]',
                isCustomersActive ? 'font-extrabold text-[#111111]' : 'font-medium text-[#111111]/60',
              )}
            >
              Customers
            </Link>
          </div>

          <Link
            to="/counter"
            aria-label="Scan a card to stamp it"
            className="mx-1 -mt-3 grid h-[60px] w-[66px] shrink-0 content-center justify-items-center gap-0.5 rounded-[20px] bg-[#B8F000] text-[#111111] shadow-[0_8px_20px_-6px_rgba(127,168,0,0.6)] transition active:scale-95"
          >
            <ScanLine className="h-6 w-6 stroke-[2.2]" />
            <span className="text-[12px] font-extrabold leading-none">Stamp</span>
          </Link>

          <div className="flex min-w-0 flex-1">
            <Link
              to="/dashboard/campaigns"
              className={cn(
                'grid h-12 flex-1 place-items-center text-[13px]',
                isMessagesActive ? 'font-extrabold text-[#111111]' : 'font-medium text-[#111111]/60',
              )}
            >
              Messages
            </Link>
            <Link
              to="/dashboard/card"
              className={cn(
                'grid h-12 flex-1 place-items-center text-[13px]',
                isCardActive ? 'font-extrabold text-[#111111]' : 'font-medium text-[#111111]/60',
              )}
            >
              Card
            </Link>
          </div>
        </div>
      </nav>
    </div>
  );
}
