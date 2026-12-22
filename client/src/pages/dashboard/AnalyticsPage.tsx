import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronLeft, Download } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useDashboard } from '@/context/DashboardContext';
import { apiRequest, buildApiUrl, getAccessToken, getActiveBusinessId } from '@/lib/api';

interface TrendsPayload {
  dailyVisits: Array<{ date: string; visits: number }>;
  weeklyVisits: Array<{ week: string; visits: number }>;
  monthlyVisits: Array<{ month: string; visits: number }>;
  dailyAcquisition: Array<{ date: string; customers: number }>;
  dailyRedemptions: Array<{ date: string; redemptions: number }>;
  segmentBreakdown: Array<{ segment: string; count: number }>;
  referralStats: Array<{ status: string; count: number }>;
  campaignStats: Array<{
    _id: string;
    name: string;
    status: string;
    stats?: { targeted: number; delivered: number };
  }>;
  totalStampsIssued: number;
  totalPointsAwarded?: number;
  inactivePercent?: number;
  eventAnalytics?: {
    totalEvents: number;
    totalEventCheckins: number;
    topEvents: Array<{
      _id: string;
      name: string;
      participantsCount: number;
      newCustomersCount: number;
      stampsAwardedTotal: number;
      status: string;
    }>;
  };
}

export function AnalyticsPage() {
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const { selectedLocationId } = useDashboard();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['analytics-trends', selectedLocationId],
    queryFn: () => apiRequest<TrendsPayload>(`/analytics/trends?days=30&locationId=${selectedLocationId}`),
  });

  async function downloadCsv(type: 'customers' | 'transactions') {
    const res = await fetch(buildApiUrl(`/analytics/export?type=${type}`), {
      headers: {
        Authorization: `Bearer ${getAccessToken() ?? ''}`,
        'x-business-id': getActiveBusinessId() ?? '',
      },
      credentials: 'include',
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}-export.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const visitSeries =
    granularity === 'daily'
      ? (data?.dailyVisits ?? []).map((d) => ({ label: d.date, visits: d.visits }))
      : granularity === 'weekly'
        ? (data?.weeklyVisits ?? []).map((w) => ({ label: w.week, visits: w.visits }))
        : (data?.monthlyVisits ?? []).map((m) => ({ label: m.month, visits: m.visits }));

  // Merge acquisition & redemptions cleanly by date so both series appear together
  const acquisitionAndRedemptions = useMemo(() => {
    const map = new Map<string, { date: string; customers: number; redemptions: number }>();
    for (const a of data?.dailyAcquisition ?? []) {
      map.set(a.date, { date: a.date, customers: a.customers, redemptions: 0 });
    }
    for (const r of data?.dailyRedemptions ?? []) {
      const existing = map.get(r.date) ?? { date: r.date, customers: 0, redemptions: 0 };
      existing.redemptions = r.redemptions;
      map.set(r.date, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [data?.dailyAcquisition, data?.dailyRedemptions]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-[#5F5F59] hover:text-[#111111]"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Back to Today
          </Link>
          <h1 className="font-display text-2xl font-bold">Visit & Retention Trends</h1>
          <p className="text-sm text-[#5F5F59]">
            How often customers visit, join, and claim rewards over the last 30 days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void downloadCsv('transactions')}>
            <Download className="h-3.5 w-3.5" />
            Export Ledger CSV
          </Button>
          <div className="inline-flex rounded-xl border border-[#E3E3DD] bg-white p-1">
            {(['daily', 'weekly', 'monthly'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                  granularity === g ? 'bg-[#B8F000] text-[#111111]' : 'text-[#5F5F59]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isError && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-sm text-rose-800">
          <span>Unable to load trends right now.</span>
          <button type="button" onClick={() => void refetch()} className="font-bold underline">
            Retry
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-2xl bg-white/70" />
          <div className="h-72 animate-pulse rounded-2xl bg-white/70" />
        </div>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">Customer Visits ({granularity})</h2>
                <Badge variant="primary">{data?.totalStampsIssued ?? 0} Stamps Issued</Badge>
              </div>
              <div className="h-60 sm:h-64">
                {visitSeries.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-xl bg-[#F4F3EE] text-xs text-[#5F5F59]">
                    No visit history yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={visitSeries} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                      <CartesianGrid stroke="#E3E3DD" strokeDasharray="3 3" />
                      <XAxis dataKey="label" stroke="#5F5F59" fontSize={10} interval="preserveStartEnd" minTickGap={24} />
                      <YAxis stroke="#5F5F59" fontSize={10} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#E3E3DD',
                          borderRadius: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="visits"
                        name="Visits"
                        stroke="#111111"
                        fill="#B8F000"
                        fillOpacity={0.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <Card className="p-4 sm:p-6">
              <h2 className="mb-4 font-semibold">New Customers & Rewards Redeemed</h2>
              <div className="h-60 sm:h-64">
                {acquisitionAndRedemptions.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-xl bg-[#F4F3EE] text-xs text-[#5F5F59]">
                    No signups or redemptions yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={acquisitionAndRedemptions} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                      <CartesianGrid stroke="#E3E3DD" strokeDasharray="3 3" />
                      <XAxis dataKey="date" stroke="#5F5F59" fontSize={10} interval="preserveStartEnd" minTickGap={24} />
                      <YAxis stroke="#5F5F59" fontSize={10} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#E3E3DD',
                          borderRadius: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="customers" name="New Customers" fill="#111111" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="redemptions" name="Rewards Redeemed" fill="#22C55E" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <Card className="p-6">
              <h3 className="font-semibold">Customer Segments</h3>
              <div className="mt-4 space-y-2">
                {(data?.segmentBreakdown ?? []).length === 0 ? (
                  <p className="text-xs text-[#5F5F59]">No customers yet.</p>
                ) : (
                  data?.segmentBreakdown.map((s) => (
                    <div
                      key={s.segment}
                      className="flex items-center justify-between rounded-xl bg-[#F4F3EE] px-3 py-2 text-sm"
                    >
                      <span className="capitalize text-[#5F5F59]">{s.segment.replace('_', ' ')}</span>
                      <span className="font-bold">{s.count}</span>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="font-semibold">Referral Performance</h3>
              <div className="mt-4 space-y-2">
                {(data?.referralStats ?? []).length === 0 ? (
                  <p className="text-xs text-[#5F5F59]">No referrals tracked yet.</p>
                ) : (
                  data?.referralStats.map((r) => (
                    <div
                      key={r.status}
                      className="flex items-center justify-between rounded-xl bg-[#F4F3EE] px-3 py-2 text-sm"
                    >
                      <span className="capitalize text-[#5F5F59]">{r.status}</span>
                      <span className="font-bold">{r.count}</span>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="font-semibold">Event Performance</h3>
              <p className="mt-1 text-xs text-[#5F5F59]">
                {data?.eventAnalytics?.totalEvents ?? 0} total events ·{' '}
                {data?.eventAnalytics?.totalEventCheckins ?? 0} check-ins
              </p>
              <div className="mt-4 space-y-2">
                {!(data?.eventAnalytics?.topEvents?.length) ? (
                  <p className="text-xs text-[#5F5F59]">No event check-ins yet.</p>
                ) : (
                  data.eventAnalytics.topEvents.map((ev) => (
                    <div
                      key={ev._id}
                      className="flex items-center justify-between rounded-xl bg-[#F4F3EE] px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium">{ev.name}</span>
                      <Badge variant="primary">{ev.participantsCount} checked in</Badge>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
