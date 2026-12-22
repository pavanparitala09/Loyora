import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  BarChart3,
  Bell,
  CalendarHeart,
  ChevronDown,
  CreditCard,
  Gift,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Settings,
  Share2,
  Store,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { CloverLogo } from '@/components/marketing/CloverLogo';
import { useAuth } from '@/context/AuthContext';
import { DashboardProvider, useDashboard } from '@/context/DashboardContext';
import { apiRequest } from '@/lib/api';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export interface DashboardLayoutProps {
  children: ReactNode;
  businessName?: string;
  userEmail?: string;
  userRole?: string;
  onLogout?: () => void;
}

interface NavGroupItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  matchPrefixes?: string[];
  badge?: string;
}

const SIDEBAR_ITEMS: NavGroupItem[] = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  {
    to: '/dashboard/program',
    label: 'My Loyalty Program',
    icon: CreditCard,
    matchPrefixes: ['/dashboard/program', '/dashboard/card', '/dashboard/designer', '/dashboard/programs', '/dashboard/counter-kit'],
  },
  { to: '/dashboard/customers', label: 'Customers', icon: Users, matchPrefixes: ['/dashboard/customers'] },
  { to: '/dashboard/events', label: 'Events', icon: CalendarHeart, matchPrefixes: ['/dashboard/events'] },
  { to: '/dashboard/rewards', label: 'Rewards', icon: Gift, matchPrefixes: ['/dashboard/rewards'] },
  { to: '/dashboard/qr', label: 'QR Codes & Scanner', icon: QrCode, matchPrefixes: ['/dashboard/qr'] },
  { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3, matchPrefixes: ['/dashboard/analytics'] },
  { to: '/dashboard/referrals', label: 'Referrals', icon: Share2, matchPrefixes: ['/dashboard/referrals'] },
  { to: '/dashboard/staff', label: 'Staff Management', icon: UserCog, matchPrefixes: ['/dashboard/staff'] },
  { to: '/dashboard/notifications', label: 'Notifications', icon: Bell, matchPrefixes: ['/dashboard/notifications'] },
  { to: '/dashboard/billing', label: 'Billing & Subscription', icon: Award, matchPrefixes: ['/dashboard/billing'] },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings, matchPrefixes: ['/dashboard/settings', '/dashboard/shop'] },
];

function DashboardShell({
  children,
  businessName = 'My Loyalty Shop',
  userEmail,
  userRole,
  onLogout,
}: DashboardLayoutProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, business, businesses, selectBusiness, setSession } = useAuth();
  const { setSelectedLocationId } = useDashboard();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneDismissed, setPhoneDismissed] = useState(false);

  const needsPhonePrompt =
    Boolean(user) &&
    user?.role !== 'super_admin' &&
    (!user?.phone || !/^\d{10}$/.test(user.phone.trim())) &&
    !phoneDismissed;

  async function saveMissingPhone(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = phoneInput.trim();
    if (!/^\d{10}$/.test(cleaned)) {
      setPhoneError('Enter a valid 10-digit mobile number.');
      return;
    }
    setSavingPhone(true);
    setPhoneError(null);
    try {
      const res = await apiRequest<{
        user: NonNullable<typeof user>;
        business: typeof business;
        businesses: typeof businesses;
      }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ phone: cleaned }),
      });
      setSession(res);
      setPhoneInput('');
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : 'Unable to save mobile number');
    } finally {
      setSavingPhone(false);
    }
  }

  const { data: notificationsData } = useQuery({
    queryKey: ['owner-notifications'],
    queryFn: () =>
      apiRequest<{
        items: Array<{ _id: string; title: string; body: string; linkUrl?: string; readAt?: string | null; createdAt: string }>;
        unreadCount: number;
      }>('/notifications'),
    refetchInterval: 45_000,
  });

  const unreadCount = notificationsData?.unreadCount ?? 0;

  function isItemActive(item: NavGroupItem): boolean {
    if (item.to === '/dashboard') return pathname === '/dashboard';
    if (item.matchPrefixes) return item.matchPrefixes.some((p) => pathname.startsWith(p));
    return pathname === item.to;
  }

  function handleGlobalSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    setMobileDrawerOpen(false);
    navigate(`/dashboard/customers?search=${encodeURIComponent(q)}`);
  }

  function handleBusinessSwitch(id: string) {
    selectBusiness(id);
    setSelectedLocationId('all');
    void queryClient.invalidateQueries();
  }

  async function markOneNotifRead(id: string) {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }).catch(() => {});
    void queryClient.invalidateQueries({ queryKey: ['owner-notifications'] });
  }

  async function markAllNotifsRead() {
    await apiRequest('/notifications/read-all', { method: 'POST' }).catch(() => {});
    void queryClient.invalidateQueries({ queryKey: ['owner-notifications'] });
  }

  const createOptions = [
    { label: 'New Event', sub: 'QR check-in & bonus stamps', to: '/dashboard/events?create=1', icon: CalendarHeart },
    { label: 'New Reward', sub: 'Free item, discount, BOGO', to: '/dashboard/rewards?create=1', icon: Gift },
    { label: 'New Loyalty Program', sub: 'Design a digital card', to: '/dashboard/program?new=1', icon: CreditCard },
  ];

  const renderSidebarLinks = (onSelect?: () => void) => (
    <div className="space-y-0.5">
      {SIDEBAR_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isItemActive(item);
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onSelect}
            className={cn(
              'flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] transition-colors',
              active
                ? 'bg-[#B8F000] font-bold text-[#111111] shadow-xs'
                : 'font-medium text-[#5F5F59] hover:bg-[#F4F3EE] hover:text-[#111111]',
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {item.to === '/dashboard/notifications' && unreadCount > 0 && (
              <span className="rounded-full bg-[#111111] px-1.5 py-0.5 text-[10px] font-bold text-white">
                {unreadCount}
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
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E3E3DD] lg:bg-white">
        <div className="flex h-[68px] items-center justify-between border-b border-[#E3E3DD] px-5">
          <Link to="/dashboard" className="flex min-w-0 items-center gap-2.5">
            <CloverLogo leafColor="#111111" accentColor="#B8F000" className="h-6 w-6 shrink-0" />
            <span className="truncate text-[16px] font-extrabold tracking-tight text-[#111111]">
              {businessName}
            </span>
          </Link>
        </div>

        <div className="px-3 pt-4 pb-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setCreateOpen((v) => !v)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#262626]"
            >
              <Plus className="h-4 w-4 text-[#B8F000]" />
              Create New
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </button>

            {createOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setCreateOpen(false)} />
                <div className="absolute inset-x-0 z-50 mt-2 rounded-2xl border border-[#E3E3DD] bg-white p-1.5 shadow-xl">
                  {createOptions.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <Link
                        key={opt.to}
                        to={opt.to}
                        onClick={() => setCreateOpen(false)}
                        className="flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition hover:bg-[#F4F3EE]"
                      >
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#111111]">{opt.label}</p>
                          <p className="text-[11px] text-[#5F5F59]">{opt.sub}</p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        <nav aria-label="Dashboard Sidebar" className="flex-1 overflow-y-auto px-3 py-2">
          {renderSidebarLinks()}
        </nav>

        <div className="border-t border-[#E3E3DD] p-3">
          <Link
            to="/counter"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#B8F000] px-4 py-2.5 text-sm font-bold text-[#111111] transition hover:bg-[#C6FB2A]"
          >
            <ScanLine className="h-4 w-4" />
            Launch Tablet Station
          </Link>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar (Desktop + Mobile) */}
        <header className="sticky top-0 z-30 border-b border-[#E3E3DD] bg-white/95 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-6">
            {/* Left: Mobile Menu Button + Business & Location Selectors */}
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMobileDrawerOpen(true)}
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] text-[#111111] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <Link to="/dashboard" className="flex min-w-0 items-center gap-2 lg:hidden">
                <CloverLogo leafColor="#111111" accentColor="#B8F000" className="h-5 w-5 shrink-0" />
                <span className="max-w-[180px] truncate text-sm font-extrabold sm:max-w-[240px]">
                  {businessName}
                </span>
              </Link>

              {businesses.length > 1 && (
                <select
                  aria-label="Switch business"
                  value={business?.id ?? ''}
                  onChange={(e) => handleBusinessSwitch(e.target.value)}
                  className="hidden h-9 rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] px-2.5 text-xs font-semibold text-[#111111] sm:block"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Center: Global Search */}
            <form onSubmit={handleGlobalSearch} className="hidden max-w-sm flex-1 md:flex">
              <div className="relative w-full">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5F5F59]" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search customers by name, email, phone…"
                  className="h-9 w-full rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] pr-3 pl-9 text-xs text-[#111111] placeholder:text-[#5F5F59] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>
            </form>

            {/* Right: Notifications Bell, Help, Account */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Link
                to="/guide"
                aria-label="Help and Support"
                className="hidden size-10 place-items-center rounded-xl border border-[#E3E3DD] text-[#5F5F59] transition hover:bg-[#F4F3EE] hover:text-[#111111] sm:grid"
              >
                <HelpCircle className="h-4 w-4" />
              </Link>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative grid size-10 place-items-center rounded-xl border border-[#E3E3DD] text-[#111111] transition hover:bg-[#F4F3EE]"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-[#111111] text-[10px] font-bold text-[#B8F000]">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                    <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E3E3DD] bg-white p-3 shadow-xl">
                      <div className="flex items-center justify-between border-b border-[#E3E3DD] pb-2">
                        <p className="text-xs font-bold text-[#111111]">Notifications</p>
                        <button
                          type="button"
                          onClick={() => void markAllNotifsRead()}
                          className="text-[11px] font-semibold text-[#5F5F59] hover:text-[#111111]"
                        >
                          Mark all read
                        </button>
                      </div>
                      <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto">
                        {(notificationsData?.items ?? []).slice(0, 6).map((n) => (
                          <Link
                            key={n._id}
                            to={n.linkUrl || '/dashboard/notifications'}
                            onClick={() => {
                              setNotifOpen(false);
                              if (!n.readAt) void markOneNotifRead(n._id);
                            }}
                            className={cn(
                              'block rounded-xl p-2 text-xs transition hover:bg-[#F4F3EE]',
                              !n.readAt && 'bg-[#B8F000]/15',
                            )}
                          >
                            <p className="font-bold text-[#111111]">{n.title}</p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-[#5F5F59]">{n.body}</p>
                          </Link>
                        ))}
                        {(!notificationsData?.items || notificationsData.items.length === 0) && (
                          <p className="py-6 text-center text-xs text-[#5F5F59]">
                            No notifications yet.
                          </p>
                        )}
                      </div>
                      <Link
                        to="/dashboard/notifications"
                        onClick={() => setNotifOpen(false)}
                        className="mt-2 block rounded-xl border border-[#E3E3DD] py-1.5 text-center text-xs font-bold text-[#111111] hover:bg-[#F4F3EE]"
                      >
                        View all notifications
                      </Link>
                    </div>
                  </>
                )}
              </div>

              {/* Account Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((o) => !o)}
                  aria-label="Account menu"
                  className="flex h-10 items-center gap-2 rounded-xl border border-[#E3E3DD] bg-white px-2.5 text-xs font-semibold text-[#111111] hover:border-[#111111]/30"
                >
                  <span className="grid size-6 place-items-center rounded-full bg-[#111111] text-[11px] font-bold text-white uppercase">
                    {(userEmail?.[0] ?? businessName?.[0] ?? 'S').toUpperCase()}
                  </span>
                  <span className="hidden xl:inline max-w-[90px] truncate">{userRole ?? 'Owner'}</span>
                </button>

                {accountOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setAccountOpen(false)} />
                    <div className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-[#E3E3DD] bg-white p-3 shadow-xl">
                      {userEmail && (
                        <div className="border-b border-[#E3E3DD] px-2 pb-2.5">
                          <p className="truncate text-xs font-bold text-[#111111]">{userEmail}</p>
                          {userRole && (
                            <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#5F5F59]">
                              Role: {userRole}
                            </p>
                          )}
                        </div>
                      )}
                      <div className="mt-2 space-y-1">
                        <Link
                          to="/dashboard/settings"
                          onClick={() => setAccountOpen(false)}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#111111] hover:bg-[#F4F3EE]"
                        >
                          <Store className="h-3.5 w-3.5" />
                          Business & Settings
                        </Link>
                        <Link
                          to="/dashboard/billing"
                          onClick={() => setAccountOpen(false)}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#111111] hover:bg-[#F4F3EE]"
                        >
                          <Award className="h-3.5 w-3.5" />
                          Billing & Subscription
                        </Link>
                        {onLogout && (
                          <button
                            type="button"
                            onClick={() => {
                              setAccountOpen(false);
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
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:px-8 lg:pb-10 lg:pt-6">
          {children}
        </main>
      </div>

      {/* Mobile Full 15-Menu Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[82%] max-w-[310px] flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-[#E3E3DD] px-4">
              <div className="flex min-w-0 items-center gap-2">
                <CloverLogo leafColor="#111111" accentColor="#B8F000" className="h-6 w-6 shrink-0" />
                <span className="truncate font-bold">{businessName}</span>
              </div>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileDrawerOpen(false)}
                className="grid size-10 place-items-center rounded-xl hover:bg-[#F4F3EE]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 border-b border-[#E3E3DD] p-3">
              {businesses.length > 1 && (
                <select
                  value={business?.id ?? ''}
                  onChange={(e) => handleBusinessSwitch(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] px-3 text-xs font-semibold"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
              <form onSubmit={handleGlobalSearch} className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5F5F59]" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search customers…"
                  className="h-10 w-full rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] pr-3 pl-9 text-xs"
                />
              </form>
            </div>

            <nav className="flex-1 overflow-y-auto p-3">
              {renderSidebarLinks(() => setMobileDrawerOpen(false))}
            </nav>

            <div className="border-t border-[#E3E3DD] p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <Link
                to="/counter"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#B8F000] px-4 py-3 text-sm font-bold text-[#111111]"
              >
                <ScanLine className="h-4 w-4" />
                Open QR Scanner
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Sticky Bottom Bar with Safe Area Padding */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E3E3DD] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex h-[66px] max-w-[540px] items-center px-2">
          <div className="flex min-w-0 flex-1">
            <Link
              to="/dashboard"
              className={cn(
                'flex h-12 flex-1 flex-col items-center justify-center gap-0.5 text-[11px]',
                pathname === '/dashboard' ? 'font-extrabold text-[#111111]' : 'font-medium text-[#5F5F59]',
              )}
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>Overview</span>
            </Link>
            <Link
              to="/dashboard/customers"
              className={cn(
                'flex h-12 flex-1 flex-col items-center justify-center gap-0.5 text-[11px]',
                pathname.startsWith('/dashboard/customers')
                  ? 'font-extrabold text-[#111111]'
                  : 'font-medium text-[#5F5F59]',
              )}
            >
              <Users className="h-4 w-4" />
              <span>Customers</span>
            </Link>
          </div>

          <Link
            to="/dashboard/qr"
            aria-label="Open QR Scanner"
            className="mx-1 -mt-3 grid h-[56px] w-[62px] shrink-0 content-center justify-items-center gap-0.5 rounded-[18px] bg-[#B8F000] text-[#111111] shadow-[0_8px_20px_-6px_rgba(127,168,0,0.6)] transition active:scale-95"
          >
            <ScanLine className="h-5 w-5 stroke-[2.2]" />
            <span className="text-[11px] font-extrabold leading-none">Scan</span>
          </Link>

          <div className="flex min-w-0 flex-1">
            <Link
              to="/dashboard/events"
              className={cn(
                'flex h-12 flex-1 flex-col items-center justify-center gap-0.5 text-[11px]',
                pathname.startsWith('/dashboard/events')
                  ? 'font-extrabold text-[#111111]'
                  : 'font-medium text-[#5F5F59]',
              )}
            >
              <CalendarHeart className="h-4 w-4" />
              <span>Events</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="flex h-12 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#5F5F59]"
            >
              <Menu className="h-4 w-4" />
              <span>All Menu</span>
            </button>
          </div>
        </div>
      </nav>

      <Modal
        open={needsPhonePrompt}
        onClose={() => setPhoneDismissed(true)}
        title="Add your mobile number"
        description="Google Sign-In doesn’t share your phone number automatically. Please add a 10-digit mobile number for account and support updates."
      >
        <form onSubmit={saveMissingPhone} className="space-y-4">
          <Input
            label="Mobile / WhatsApp Number *"
            type="tel"
            inputMode="numeric"
            required
            minLength={10}
            maxLength={10}
            pattern="[0-9]{10}"
            title="Enter a valid 10-digit mobile number"
            placeholder="9876543210"
            hint="10-digit mobile number"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
          />
          {phoneError && <p className="text-xs font-medium text-rose-600">{phoneError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setPhoneDismissed(true)}>
              Skip for now
            </Button>
            <Button type="submit" variant="primary" isLoading={savingPhone}>
              Save Mobile Number
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function DashboardLayout(props: DashboardLayoutProps) {
  return (
    <DashboardProvider>
      <DashboardShell {...props} />
    </DashboardProvider>
  );
}
