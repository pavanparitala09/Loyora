import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Palette,
  QrCode,
  Megaphone,
  BarChart3,
  MapPin,
  UserCog,
  Receipt,
  Menu,
  X,
  LogOut,
  MonitorSmartphone,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { CloverLogo } from '@/components/marketing/CloverLogo';

const DASHBOARD_LINKS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/designer', label: 'Card Designer', icon: Palette },
  { to: '/dashboard/programs', label: 'Loyalty Programs', icon: CreditCard },
  { to: '/dashboard/customers', label: 'Customers', icon: Users },
  { to: '/dashboard/counter-kit', label: 'Counter Kit', icon: QrCode },
  { to: '/counter', label: 'Counter Station', icon: MonitorSmartphone },
  { to: '/dashboard/campaigns', label: 'Campaigns & Retention', icon: Megaphone },
  { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/dashboard/locations', label: 'Locations', icon: MapPin },
  { to: '/dashboard/staff', label: 'Staff & Roles', icon: UserCog },
  { to: '/dashboard/billing', label: 'Plan & Billing', icon: Receipt },
];

export interface DashboardLayoutProps {
  children: ReactNode;
  businessName?: string;
  userEmail?: string;
  userRole?: string;
  onLogout?: () => void;
}

export function DashboardLayout({
  children,
  businessName = 'My Loyalty Shop',
  userEmail,
  userRole,
  onLogout,
}: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <Link to="/" className="flex items-center gap-2.5 px-2">
          <CloverLogo leafColor="#111111" accentColor="#B8F000" />
          <div>
            <p className="font-sans text-sm font-bold lowercase text-[#111111]">fourth visit</p>
            <p className="max-w-[145px] truncate text-xs text-[#5F5F59]">{businessName}</p>
          </div>
        </Link>

        <nav className="space-y-1">
          {DASHBOARD_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-[#B8F000] text-[#111111]'
                      : 'text-[#5F5F59] hover:bg-white hover:text-[#111111]',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-[#E3E3DD] pt-4">
        {userEmail && (
          <div className="px-2">
            <p className="truncate text-xs font-semibold text-[#111111]">{userEmail}</p>
            {userRole && (
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F5F59]">
                {userRole}
              </p>
            )}
          </div>
        )}
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#5F5F59] transition-colors hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="mk-root flex min-h-screen bg-white text-[#111111]">
      <aside className="hidden w-64 shrink-0 border-r border-[#E3E3DD] bg-[#F1F1ED] lg:block">
        {navContent}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 border-r border-[#E3E3DD] bg-[#F1F1ED]">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-[#5F5F59] hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-[#E3E3DD] bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
            className="rounded-lg p-2 text-[#111111] hover:bg-[#F1F1ED]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-sans text-sm font-bold">{businessName}</span>
          <div className="w-9" />
        </header>
        <main className="flex-1 bg-white p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
