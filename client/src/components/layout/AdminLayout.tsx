import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Award,
  Bell,
  Building2,
  ClipboardCheck,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/businesses', label: 'All Businesses', icon: Building2 },
  { to: '/admin/requests', label: 'Premium Requests', icon: ClipboardCheck },
  { to: '/admin/subscriptions', label: 'Premium Subscriptions', icon: Award },
  { to: '/admin/payments', label: 'Payments & Records', icon: CreditCard },
  { to: '/admin/messages', label: 'Support Messages', icon: MessageSquare },
  { to: '/admin/logs', label: 'Activity Logs', icon: Activity },
  { to: '/admin/settings', label: 'Platform Settings', icon: Settings },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: pendingReqs = [] } = useQuery({
    queryKey: ['admin-pending-count'],
    queryFn: () => apiRequest<Array<{ _id: string }>>('/admin/premium-requests?status=pending'),
    refetchInterval: 45_000,
  });

  const { data: supportData } = useQuery({
    queryKey: ['admin-support-count'],
    queryFn: () => apiRequest<{ openCount: number }>('/admin/support-messages?status=open'),
    refetchInterval: 45_000,
  });
  const openMessagesCount = supportData?.openCount ?? 0;

  function isActive(to: string) {
    if (to === '/admin') return pathname === '/admin';
    return pathname.startsWith(to);
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/admin/businesses?search=${encodeURIComponent(q)}` : '/admin/businesses');
    setDrawerOpen(false);
  }

  const renderNav = (onSelect?: () => void) => (
    <div className="space-y-1">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.to);
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onSelect}
            className={cn(
              'flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-[13.5px] transition',
              active
                ? 'bg-[#B8F000] font-bold text-[#111111]'
                : 'font-medium text-white/70 hover:bg-white/10 hover:text-white',
            )}
          >
            <span className="flex items-center gap-2.5">
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </span>
            {item.to === '/admin/requests' && pendingReqs.length > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {pendingReqs.length}
              </span>
            )}
            {item.to === '/admin/messages' && openMessagesCount > 0 && (
              <span className="rounded-full bg-[#B8F000] px-1.5 py-0.5 text-[10px] font-bold text-[#111111]">
                {openMessagesCount}
              </span>
            )}
          </NavLink>
        );
      })}
    </div>
  );

  return (
    <div
      className="flex min-h-dvh bg-[#F4F3EE] text-[#111111]"
      style={{ fontFamily: "'Bricolage Grotesque', 'Inter', system-ui, sans-serif" }}
    >
      {/* Dedicated Dark Admin Sidebar */}
      <aside className="hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col lg:bg-[#111111] lg:text-white">
        <div className="flex h-[68px] items-center gap-2.5 border-b border-white/10 px-5">
          <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#B8F000] text-[#111111]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-base font-extrabold leading-none">Loyora Admin</p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/50">
              Platform Control
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3">{renderNav()}</nav>

        <div className="border-t border-white/10 p-4">
          <div className="rounded-xl bg-white/5 p-3 text-xs">
            <p className="font-bold text-white">{user?.name || 'Admin'}</p>
            <p className="truncate text-[11px] text-white/60">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 py-2 text-xs font-bold text-white/80 hover:bg-white/10"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#E3E3DD] bg-white/95 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Open admin menu"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
                className="grid size-10 place-items-center rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="font-display text-sm font-extrabold lg:hidden">Loyora Admin</span>
            </div>

            <form onSubmit={handleSearch} className="hidden max-w-md flex-1 sm:flex">
              <div className="relative w-full">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5F5F59]" />
                <input
                  type="search"
                  placeholder="Global search businesses by name or owner email…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 w-full rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] pr-3 pl-9 text-xs focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>
            </form>

            <div className="flex items-center gap-2.5">
              <Link
                to="/admin/requests"
                aria-label="Pending premium requests"
                className="relative grid size-9 place-items-center rounded-xl border border-[#E3E3DD] text-[#111111] hover:bg-[#F4F3EE]"
              >
                <Bell className="h-4 w-4" />
                {pendingReqs.length > 0 && (
                  <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
                    {pendingReqs.length}
                  </span>
                )}
              </Link>
              <div className="hidden items-center gap-2 rounded-xl border border-[#E3E3DD] px-2.5 py-1.5 text-xs md:flex">
                <span className="grid size-6 place-items-center rounded-full bg-[#111111] text-[10px] font-bold text-[#B8F000]">
                  A
                </span>
                <span className="max-w-[180px] truncate font-semibold">{user?.email}</span>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E3E3DD] px-3 text-xs font-bold hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-3 pb-[calc(5.75rem+env(safe-area-inset-bottom))] pt-4 sm:p-6 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 flex h-full w-[82%] max-w-[300px] flex-col bg-[#111111] text-white">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <span className="font-display font-extrabold">Loyora Admin</span>
              <button
                type="button"
                aria-label="Close admin menu"
                onClick={() => setDrawerOpen(false)}
                className="grid size-9 place-items-center rounded-xl hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSearch} className="border-b border-white/10 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-white/50" />
                <input
                  type="search"
                  placeholder="Search businesses or emails…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/15 bg-white/10 pr-3 pl-9 text-xs text-white placeholder:text-white/50 focus:border-[#B8F000] focus:outline-none"
                />
              </div>
            </form>
            <nav className="flex-1 overflow-y-auto p-3">
              {renderNav(() => setDrawerOpen(false))}
            </nav>
            <div className="border-t border-white/10 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <div className="rounded-xl bg-white/5 p-3 text-xs">
                <p className="font-bold text-white">{user?.name || 'Admin'}</p>
                <p className="truncate text-[11px] text-white/60">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 py-2.5 text-xs font-bold text-white/80 hover:bg-white/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Sticky Admin Bottom Navigation */}
      <nav
        aria-label="Admin Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#111111]/95 pb-[env(safe-area-inset-bottom)] text-white backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-[64px] max-w-[540px] grid-cols-5 items-center px-1">
          {[
            { to: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
            { to: '/admin/businesses', label: 'Shops', icon: Building2, exact: false },
            {
              to: '/admin/requests',
              label: 'Requests',
              icon: ClipboardCheck,
              exact: false,
              badge: pendingReqs.length,
            },
            { to: '/admin/payments', label: 'Payments', icon: CreditCard, exact: false },
          ].map((item) => {
            const Icon = item.icon;
            const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'relative flex h-12 flex-col items-center justify-center gap-0.5 text-[10.5px] transition',
                  active ? 'font-extrabold text-[#B8F000]' : 'font-medium text-white/65',
                )}
              >
                <span className="relative">
                  <Icon className="h-4 w-4" />
                  {item.badge ? (
                    <span className="absolute -top-1.5 -right-2.5 grid min-w-[16px] place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  ) : null}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex h-12 flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium text-white/65"
          >
            <Menu className="h-4 w-4" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
