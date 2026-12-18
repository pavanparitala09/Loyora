import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Gift,
  Megaphone,
  Palette,
  Printer,
  QrCode,
  Users,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface OverviewPayload {
  business?: {
    name: string;
    currency: string;
    averageTicketCents: number;
  };
  kpis: {
    totalCustomers: number;
    newRegulars: number;
    totalVisits: number;
    rewardsRedeemed: number;
    recoveredCustomerRevenueCents: number;
    retentionRatePercent: number;
    activeCards: number;
  };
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

function formatMoney(cents: number, currency = 'USD'): string {
  const sym = currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
  const amount = cents / 100;
  return `${sym}${amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2)}`;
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
  const [qrOpen, setQrOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: () => apiRequest<OverviewPayload>('/analytics/overview'),
  });

  const { data: joinQr } = useQuery({
    queryKey: ['join-qr'],
    queryFn: () => apiRequest<{ joinUrl: string; qrDataUrl: string }>('/qr/join-code'),
  });

  const kpis = data?.kpis;
  const currency = data?.business?.currency ?? 'USD';
  const shopName = data?.business?.name ?? business?.name ?? 'Your Shop';

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* Warm Dark Hero Card */}
      <section className="relative overflow-hidden rounded-[24px] bg-[#111111] p-6 text-white lg:rounded-[30px] lg:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-[#B8F000]/15 blur-2xl lg:h-64 lg:w-64"
        />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#B8F000]">Today</p>
            <h1 className="font-display mt-2 text-[34px] font-extrabold leading-[1.02] tracking-tight sm:text-[46px]">
              {shopName}
            </h1>
            <p className="mt-2 max-w-xl text-[15px] text-white/75">
              See who visited today, stamp cards at checkout, and track customers coming back.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <QrCode className="h-4 w-4" />
              Show Join QR
            </button>
            <Link
              to="/counter"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] transition hover:bg-[#C6FB2A]"
            >
              Stamp a card
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {isError && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-sm text-rose-800">
          <span>Unable to load shop metrics right now.</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="font-bold underline underline-offset-4"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4 Crisp Hero KPI Tiles matching FourthVisit Dashboard */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-[24px] bg-white/70 lg:h-44" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <div className="flex min-h-[132px] flex-col justify-between rounded-[24px] bg-[#B8F000] p-5 lg:min-h-[172px] lg:rounded-[28px] lg:p-6">
            <span className="text-[14px] font-semibold text-[#111111]/80">New regulars</span>
            <div>
              <p className="font-display text-[44px] font-extrabold leading-none tabular-nums lg:text-[62px]">
                {kpis?.newRegulars ?? 0}
              </p>
              <p className="mt-1.5 text-[12.5px] text-[#111111]/70">visited 3+ times</p>
            </div>
          </div>

          <div className="flex min-h-[132px] flex-col justify-between rounded-[24px] border border-[#E3E3DD] bg-white p-5 lg:min-h-[172px] lg:rounded-[28px] lg:p-6">
            <span className="text-[14px] font-semibold text-[#5F5F59]">Visits</span>
            <div>
              <p className="font-display text-[44px] font-extrabold leading-none tabular-nums lg:text-[62px]">
                {kpis?.totalVisits ?? 0}
              </p>
              <p className="mt-1.5 text-[12.5px] text-[#5F5F59]">stamps & check-ins</p>
            </div>
          </div>

          <div className="flex min-h-[132px] flex-col justify-between rounded-[24px] bg-[#C5EBCF] p-5 lg:min-h-[172px] lg:rounded-[28px] lg:p-6">
            <span className="text-[14px] font-semibold text-[#111111]/80">Rewards used</span>
            <div>
              <p className="font-display text-[44px] font-extrabold leading-none tabular-nums lg:text-[62px]">
                {kpis?.rewardsRedeemed ?? 0}
              </p>
              <p className="mt-1.5 text-[12.5px] text-[#111111]/70">
                {kpis?.retentionRatePercent ?? 0}% customer retention
              </p>
            </div>
          </div>

          <div className="flex min-h-[132px] flex-col justify-between rounded-[24px] bg-[#111111] p-5 text-white lg:min-h-[172px] lg:rounded-[28px] lg:p-6">
            <span className="text-[14px] font-semibold text-white/75">Members</span>
            <div>
              <p className="font-display text-[44px] font-extrabold leading-none tabular-nums lg:text-[62px]">
                {kpis?.totalCustomers ?? 0}
              </p>
              <p className="mt-1.5 text-[12.5px] text-white/65">
                {kpis && kpis.recoveredCustomerRevenueCents > 0
                  ? `${formatMoney(kpis.recoveredCustomerRevenueCents, currency)} won back`
                  : `${kpis?.activeCards ?? 0} active passes`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Activity + Quick Actions */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <section className="rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 pb-3">
            <h2 className="text-[19px] font-bold tracking-tight">Recent activity</h2>
            <Link
              to="/dashboard/customers"
              className="text-xs font-semibold text-[#5F5F59] hover:text-[#111111]"
            >
              View all customers →
            </Link>
          </div>

          {!data?.recentActivity?.length ? (
            <div className="rounded-2xl bg-[#F4F3EE] p-6 text-center">
              <p className="text-sm font-semibold text-[#111111]">No customer visits yet</p>
              <p className="mt-1 text-xs text-[#5F5F59]">
                Put your Join QR poster on your counter or stamp your first visitor now.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link
                  to="/dashboard/card?tab=kit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E3E3DD] bg-white px-4 text-xs font-semibold text-[#111111] hover:border-[#111111]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Get Counter Poster
                </Link>
                <Link
                  to="/counter"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#B8F000] px-4 text-xs font-bold text-[#111111]"
                >
                  Open Stamp Scanner
                </Link>
              </div>
            </div>
          ) : (
            <ol className="divide-y divide-[#E3E3DD]">
              {data.recentActivity.map((act) => (
                <li key={act.id} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                  <div className="min-w-0">
                    {act.customerId ? (
                      <Link
                        to={`/dashboard/customers/${act.customerId}`}
                        className="font-bold text-[#111111] hover:underline"
                      >
                        {act.customerName}
                      </Link>
                    ) : (
                      <span className="font-bold text-[#111111]">{act.customerName}</span>
                    )}{' '}
                    {act.kind === 'redemption' ? (
                      <span className="ml-1 inline-block rounded-[6px] bg-[#B8F000] px-1.5 py-0.5 text-xs font-bold text-[#111111]">
                        redeemed {act.detail}
                      </span>
                    ) : (
                      <span className="text-[#5F5F59]">
                        got a stamp{act.staffName ? ` · by ${act.staffName}` : ''}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-xs text-[#5F5F59]">
                    {formatRelative(act.createdAt)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="space-y-3 rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6 lg:col-span-5">
          <h2 className="text-[19px] font-bold tracking-tight">Quick actions</h2>
          <div className="space-y-2">
            <Link
              to="/dashboard/card"
              className="flex items-center justify-between rounded-2xl bg-[#F4F3EE] p-3.5 transition hover:bg-[#ECEBE4]"
            >
              <div className="flex items-center gap-3">
                <div className="grid size-9 place-items-center rounded-xl bg-white">
                  <Palette className="h-4 w-4 text-[#111111]" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#111111]">Customize your card</p>
                  <p className="text-xs text-[#5F5F59]">Edit colors, stamps, logo & reward</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#5F5F59]" />
            </Link>

            <Link
              to="/dashboard/card?tab=kit"
              className="flex items-center justify-between rounded-2xl bg-[#F4F3EE] p-3.5 transition hover:bg-[#ECEBE4]"
            >
              <div className="flex items-center gap-3">
                <div className="grid size-9 place-items-center rounded-xl bg-white">
                  <Printer className="h-4 w-4 text-[#111111]" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#111111]">Print Counter Kit</p>
                  <p className="text-xs text-[#5F5F59]">Poster, table tent & Instagram QR</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#5F5F59]" />
            </Link>

            <Link
              to="/dashboard/campaigns"
              className="flex items-center justify-between rounded-2xl bg-[#F4F3EE] p-3.5 transition hover:bg-[#ECEBE4]"
            >
              <div className="flex items-center gap-3">
                <div className="grid size-9 place-items-center rounded-xl bg-white">
                  <Megaphone className="h-4 w-4 text-[#111111]" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#111111]">Message regulars</p>
                  <p className="text-xs text-[#5F5F59]">Send offers or win-back alerts</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#5F5F59]" />
            </Link>

            <Link
              to="/dashboard/analytics"
              className="flex items-center justify-between rounded-2xl bg-[#F4F3EE] p-3.5 transition hover:bg-[#ECEBE4]"
            >
              <div className="flex items-center gap-3">
                <div className="grid size-9 place-items-center rounded-xl bg-white">
                  <BarChart3 className="h-4 w-4 text-[#111111]" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#111111]">View visit trends</p>
                  <p className="text-xs text-[#5F5F59]">Daily, weekly & retention breakdown</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#5F5F59]" />
            </Link>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-[#F4F3EE] px-4 py-3 text-xs text-[#5F5F59]">
            <span className="flex items-center gap-1.5 font-medium">
              <Users className="h-3.5 w-3.5" /> {kpis?.activeCards ?? 0} active cards
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <Gift className="h-3.5 w-3.5" /> {kpis?.rewardsRedeemed ?? 0} rewards claimed
            </span>
          </div>
        </section>
      </div>

      <Modal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title="Customer Join QR"
        description="Have new customers scan this to save your card directly on their phone."
      >
        {joinQr ? (
          <div className="space-y-4 text-center">
            <img
              src={joinQr.qrDataUrl}
              alt="Shop Joining QR"
              className="mx-auto h-56 w-56 rounded-2xl border border-[#E3E3DD] bg-white p-3"
            />
            <p className="break-all rounded-xl bg-[#F4F3EE] px-3 py-2 font-mono text-xs text-[#111111]">
              {joinQr.joinUrl}
            </p>
            <Link
              to="/dashboard/card?tab=kit"
              onClick={() => setQrOpen(false)}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#B8F000] px-5 text-xs font-bold text-[#111111]"
            >
              <Printer className="h-3.5 w-3.5" />
              Download Printable Posters
            </Link>
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-[#5F5F59]">Generating QR code…</p>
        )}
      </Modal>
    </div>
  );
}
