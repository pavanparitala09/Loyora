import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarHeart,
  Download,
  Gift,
  Palette,
  Plus,
  QrCode,
  ScanLine,
  Users,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useDashboard } from '@/context/DashboardContext';

interface OverviewPayload {
  business?: {
    name: string;
    currency: string;
    averageTicketCents: number;
  };
  kpis: {
    totalCustomers: number;
    newCustomers: number;
    newRegulars: number;
    totalVisits: number;
    totalStampsAwarded: number;
    rewardsRedeemed: number;
    recoveredCustomerRevenueCents: number;
    retentionRatePercent: number;
    repeatCustomerPercent: number;
    activeCards: number;
    activeEvents: number;
  };
  programSummary: {
    id: string;
    name: string;
    cardType: string;
    status: string;
    enrolledCustomers: number;
    totalStampsIssued: number;
    rewardsAvailable: number;
  } | null;
  upcomingEvents: Array<{
    _id: string;
    name: string;
    startAt: string;
    endAt: string;
    status: string;
    participantsCount: number;
    maxParticipants: number | null;
  }>;
  topCustomers: Array<{
    _id: string;
    firstName: string;
    email?: string;
    totalVisits: number;
    totalSpentCents: number;
    segment: string;
  }>;
  recentActivity: Array<{
    id: string;
    kind: 'visit' | 'redemption';
    customerId?: string;
    customerName: string;
    staffName?: string;
    detail?: string;
    createdAt: string;
  }>;
}

function formatMoney(cents: number): string {
  const amount = cents / 100;
  const formatted =
    cents % 100 === 0
      ? amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })
      : amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `₹${formatted}`;
}

function formatRelative(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return days === 1 ? 'yesterday' : `${days}d ago`;
}

export function DashboardOverviewPage() {
  const { business } = useAuth();
  const { selectedLocationId } = useDashboard();
  const [range, setRange] = useState<'all' | 'today' | '7d' | '30d' | '90d' | 'custom'>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [qrOpen, setQrOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['analytics-overview', range, customFrom, customTo, selectedLocationId],
    queryFn: () => {
      const qs = new URLSearchParams({ range, locationId: selectedLocationId });
      if (range === 'custom' && customFrom) qs.set('from', customFrom);
      if (range === 'custom' && customTo) qs.set('to', customTo);
      return apiRequest<OverviewPayload>(`/analytics/overview?${qs.toString()}`);
    },
  });

  const { data: joinQr } = useQuery({
    queryKey: ['join-qr'],
    queryFn: () => apiRequest<{ joinUrl: string; qrDataUrl: string }>('/qr/join-code'),
  });

  const kpis = data?.kpis;
  const shopName = data?.business?.name ?? business?.name ?? 'Your Shop';

  return (
    <div className="space-y-5">
      {/* Hero + Date Filters */}
      <section className="relative overflow-hidden rounded-[24px] bg-[#111111] p-5 text-white sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-44 w-44 rounded-full bg-[#B8F000]/15 blur-2xl"
        />
        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#B8F000]">
              Overview
            </p>
            <h1 className="font-display mt-1.5 text-[28px] font-extrabold leading-tight tracking-tight sm:text-[40px]">
              {shopName}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-white/75">
              Track customer growth, stamps, upcoming events, and reward redemptions in real time.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20 sm:h-10 sm:text-sm"
            >
              <QrCode className="h-4 w-4 shrink-0" />
              Business QR
            </button>
            <Link
              to="/dashboard/events?create=1"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20 sm:h-10 sm:text-sm"
            >
              <Plus className="h-4 w-4 shrink-0" />
              Create Event
            </Link>
            <Link
              to="/dashboard/qr"
              className="col-span-2 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#B8F000] px-5 text-sm font-bold text-[#111111] transition hover:bg-[#C6FB2A] sm:h-10"
            >
              <ScanLine className="h-4 w-4 shrink-0" />
              Open Scanner
            </Link>
          </div>
        </div>

        {/* Date Filter Bar */}
        <div className="relative mt-5 flex flex-nowrap items-center gap-1.5 overflow-x-auto border-t border-white/15 pb-1 pt-4 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {[
            { id: 'today' as const, label: 'Today' },
            { id: '7d' as const, label: 'Last 7d' },
            { id: '30d' as const, label: 'Last 30d' },
            { id: '90d' as const, label: 'Last 90d' },
            { id: 'all' as const, label: 'All Time' },
            { id: 'custom' as const, label: 'Custom' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRange(f.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                range === f.id
                  ? 'bg-[#B8F000] text-[#111111]'
                  : 'bg-white/10 text-white/75 hover:bg-white/20'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {range === 'custom' && (
          <div className="relative mt-3 flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="h-9 flex-1 rounded-lg bg-white px-2.5 text-xs text-[#111111] sm:flex-none"
            />
            <span className="text-xs text-white/60">to</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="h-9 flex-1 rounded-lg bg-white px-2.5 text-xs text-[#111111] sm:flex-none"
            />
          </div>
        )}
      </section>

      {isError && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-sm text-rose-800">
          <span>Unable to load shop metrics right now.</span>
          <button type="button" onClick={() => void refetch()} className="font-bold underline">
            Retry
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-[22px] bg-white" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="flex min-h-[118px] flex-col justify-between rounded-[22px] bg-[#B8F000] p-4 sm:p-5">
            <span className="text-xs font-bold text-[#111111]/80 sm:text-sm">Total Customers</span>
            <div>
              <p className="font-display text-3xl font-extrabold leading-none tabular-nums sm:text-5xl">
                {kpis?.totalCustomers ?? 0}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-[#111111]/75">
                +{kpis?.newCustomers ?? 0} new · {kpis?.activeCards ?? 0} active cards
              </p>
            </div>
          </div>

          <div className="flex min-h-[118px] flex-col justify-between rounded-[22px] border border-[#E3E3DD] bg-white p-4 sm:p-5">
            <span className="text-xs font-bold text-[#5F5F59] sm:text-sm">Total Visits & Stamps</span>
            <div>
              <p className="font-display text-3xl font-extrabold leading-none tabular-nums sm:text-5xl">
                {kpis?.totalVisits ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-[#5F5F59]">
                {kpis?.totalStampsAwarded ?? 0} stamps awarded
              </p>
            </div>
          </div>

          <div className="flex min-h-[118px] flex-col justify-between rounded-[22px] bg-[#C5EBCF] p-4 sm:p-5">
            <span className="text-xs font-bold text-[#111111]/80 sm:text-sm">Rewards Redeemed</span>
            <div>
              <p className="font-display text-3xl font-extrabold leading-none tabular-nums sm:text-5xl">
                {kpis?.rewardsRedeemed ?? 0}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-[#111111]/75">
                {kpis?.retentionRatePercent ?? 0}% repeat retention
              </p>
            </div>
          </div>

          <div className="flex min-h-[118px] flex-col justify-between rounded-[22px] bg-[#111111] p-4 text-white sm:p-5">
            <span className="text-xs font-bold text-white/75 sm:text-sm">Active Events</span>
            <div>
              <p className="font-display text-3xl font-extrabold leading-none tabular-nums text-[#B8F000] sm:text-5xl">
                {kpis?.activeEvents ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-white/70">
                {kpis?.newRegulars ?? 0} regulars ·{' '}
                {kpis && kpis.recoveredCustomerRevenueCents > 0
                  ? `${formatMoney(kpis.recoveredCustomerRevenueCents)} won back`
                  : `${kpis?.repeatCustomerPercent ?? 0}% repeat`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Program Summary + Upcoming Events */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold sm:text-lg">Loyalty Program Summary</h2>
            <Link
              to="/dashboard/program"
              className="text-xs font-bold text-[#111111] underline underline-offset-4"
            >
              Manage →
            </Link>
          </div>
          {data?.programSummary ? (
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-[#F4F3EE] p-3.5">
                <div>
                  <p className="font-bold text-[#111111]">{data.programSummary.name}</p>
                  <p className="text-xs capitalize text-[#5F5F59]">
                    Type: {data.programSummary.cardType.replace(/_/g, ' ')}
                  </p>
                </div>
                <Badge variant={data.programSummary.status === 'active' ? 'success' : 'warning'}>
                  {data.programSummary.status}
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl border border-[#E3E3DD] p-2.5">
                  <p className="font-display text-xl font-extrabold">
                    {data.programSummary.enrolledCustomers}
                  </p>
                  <p className="text-[11px] text-[#5F5F59]">Enrolled</p>
                </div>
                <div className="rounded-xl border border-[#E3E3DD] p-2.5">
                  <p className="font-display text-xl font-extrabold">
                    {data.programSummary.totalStampsIssued}
                  </p>
                  <p className="text-[11px] text-[#5F5F59]">Stamps</p>
                </div>
                <div className="rounded-xl border border-[#E3E3DD] p-2.5">
                  <p className="font-display text-xl font-extrabold">
                    {data.programSummary.rewardsAvailable}
                  </p>
                  <p className="text-[11px] text-[#5F5F59]">Rewards</p>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-[#5F5F59]">
              Create your loyalty card to start enrolling customers.
            </p>
          )}
        </section>

        <section className="rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold sm:text-lg">
              <CalendarHeart className="h-4 w-4" />
              Upcoming & Live Events
            </h2>
            <Link
              to="/dashboard/events?create=1"
              className="inline-flex items-center gap-1 rounded-full bg-[#B8F000] px-3 py-1 text-xs font-bold text-[#111111]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Event
            </Link>
          </div>

          {!data?.upcomingEvents?.length ? (
            <div className="mt-4 rounded-xl bg-[#F4F3EE] p-5 text-center text-xs text-[#5F5F59]">
              No upcoming events scheduled. Launch a Weekend Special or Bonus Stamp event!
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {data.upcomingEvents.map((ev) => (
                <Link
                  key={ev._id}
                  to={`/dashboard/events/${ev._id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3E3DD] bg-[#F4F3EE]/60 px-3.5 py-2.5 transition hover:border-[#111111]"
                >
                  <div>
                    <p className="text-sm font-bold text-[#111111]">{ev.name}</p>
                    <p className="text-xs text-[#5F5F59]">
                      {new Date(ev.startAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {ev.participantsCount}
                      {ev.maxParticipants ? ` / ${ev.maxParticipants}` : ''} joined
                    </p>
                  </div>
                  <Badge variant={ev.status === 'live' ? 'success' : 'primary'}>{ev.status}</Badge>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Activity + Top Customers + Quick Actions */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <section className="rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-base font-bold sm:text-lg">Recent Activity</h2>
            <Link to="/dashboard/customers" className="text-xs font-semibold text-[#5F5F59] hover:text-[#111111]">
              View all →
            </Link>
          </div>
          {!data?.recentActivity?.length ? (
            <p className="py-6 text-center text-xs text-[#5F5F59]">No recent visits or redemptions yet.</p>
          ) : (
            <ul className="divide-y divide-[#E3E3DD]">
              {data.recentActivity.slice(0, 7).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#111111]">
                      {item.customerId ? (
                        <Link to={`/dashboard/customers/${item.customerId}`} className="hover:underline">
                          {item.customerName}
                        </Link>
                      ) : (
                        item.customerName
                      )}
                      <span className="font-normal text-[#5F5F59]">
                        {' '}
                        {item.kind === 'redemption'
                          ? `redeemed ${item.detail || 'a reward'}`
                          : 'earned a stamp'}
                      </span>
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#5F5F59]">
                    {formatRelative(item.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-base font-bold sm:text-lg">Top Customers</h2>
            <Link to="/dashboard/customers" className="text-xs font-semibold text-[#5F5F59]">
              Directory →
            </Link>
          </div>
          {!data?.topCustomers?.length ? (
            <p className="py-6 text-center text-xs text-[#5F5F59]">No customer leaderboard yet.</p>
          ) : (
            <ul className="space-y-2">
              {data.topCustomers.map((c, idx) => (
                <li key={c._id}>
                  <Link
                    to={`/dashboard/customers/${c._id}`}
                    className="flex items-center justify-between rounded-xl bg-[#F4F3EE]/60 px-3 py-2 text-xs hover:bg-[#F4F3EE]"
                  >
                    <span className="font-bold text-[#111111]">
                      #{idx + 1} {c.firstName}
                    </span>
                    <span className="font-semibold text-[#5F5F59]">{c.totalVisits} visits</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6 lg:col-span-3">
          <h2 className="pb-3 text-base font-bold sm:text-lg">Quick Actions</h2>
          <div className="space-y-2">
            {[
              { to: '/dashboard/events?create=1', label: 'Create an Event', icon: CalendarHeart },
              { to: '/dashboard/rewards?create=1', label: 'Add a Reward', icon: Gift },
              { to: '/dashboard/program', label: 'Edit Card Design', icon: Palette },
              { to: '/dashboard/customers', label: 'View Customers', icon: Users },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <Link
                  key={act.to}
                  to={act.to}
                  className="flex items-center justify-between rounded-xl border border-[#E3E3DD] px-3 py-2.5 text-xs font-bold text-[#111111] transition hover:bg-[#F4F3EE]"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    {act.label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#5F5F59]" />
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* Business Join QR Modal */}
      <Modal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title="Customer Joining QR"
        description="Customers scan this code once to join and add your loyalty card."
      >
        {joinQr ? (
          <div className="space-y-4 text-center">
            <img
              src={joinQr.qrDataUrl}
              alt="Shop joining QR code"
              className="mx-auto h-56 w-56 rounded-2xl border border-[#E3E3DD] bg-white p-3"
            />
            <p className="break-all rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] p-2.5 font-mono text-xs">
              {joinQr.joinUrl}
            </p>
            <a
              href={joinQr.qrDataUrl}
              download={`${business?.slug || 'business'}-join-qr.png`}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#B8F000] px-5 text-xs font-bold text-[#111111]"
            >
              <Download className="h-4 w-4" />
              Download QR Code
            </a>
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-[#5F5F59]">Generating QR code…</p>
        )}
      </Modal>
    </div>
  );
}
