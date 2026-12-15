import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { apiRequest } from '@/lib/api';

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
}

export function AnalyticsPage() {
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const { data } = useQuery({
    queryKey: ['analytics-trends'],
    queryFn: () => apiRequest<TrendsPayload>('/analytics/trends?days=30'),
  });

  const visitSeries =
    granularity === 'daily'
      ? (data?.dailyVisits ?? []).map((d) => ({ label: d.date, visits: d.visits }))
      : granularity === 'weekly'
        ? (data?.weeklyVisits ?? []).map((w) => ({ label: w.week, visits: w.visits }))
        : (data?.monthlyVisits ?? []).map((m) => ({ label: m.month, visits: m.visits }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Retention & Performance Analytics</h1>
          <p className="text-sm text-[#5F5F59]">
            Real-time visit trends, acquisition, redemptions, referrals, and campaign delivery.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-1">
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Customer Visits ({granularity})</h2>
            <Badge variant="primary">{data?.totalStampsIssued ?? 0} Stamps Issued</Badge>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={visitSeries}>
                <CartesianGrid stroke="#E3E3DD" strokeDasharray="3 3" />
                <XAxis dataKey="label" stroke="#5F5F59" fontSize={11} />
                <YAxis stroke="#5F5F59" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#F1F1ED',
                    borderColor: '#E3E3DD',
                    borderRadius: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="visits"
                  stroke="#111111"
                  fill="#B8F000"
                  fillOpacity={0.45}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 font-semibold">Customer Acquisition & Redemptions</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.dailyAcquisition ?? []}>
                <CartesianGrid stroke="#E3E3DD" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="#5F5F59" fontSize={11} />
                <YAxis stroke="#5F5F59" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#F1F1ED',
                    borderColor: '#E3E3DD',
                    borderRadius: '12px',
                  }}
                />
                <Bar dataKey="customers" fill="#111111" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="p-6">
          <h3 className="font-semibold">Customer Segments</h3>
          <div className="mt-4 space-y-2">
            {(data?.segmentBreakdown ?? []).map((s) => (
              <div
                key={s.segment}
                className="flex items-center justify-between rounded-xl bg-[#F1F1ED] px-3 py-2 text-sm"
              >
                <span className="capitalize text-[#5F5F59]">{s.segment}</span>
                <span className="font-bold">{s.count}</span>
              </div>
            ))}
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
                  className="flex items-center justify-between rounded-xl bg-[#F1F1ED] px-3 py-2 text-sm"
                >
                  <span className="capitalize text-[#5F5F59]">{r.status}</span>
                  <span className="font-bold">{r.count}</span>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold">Campaign Delivery</h3>
          <div className="mt-4 space-y-2">
            {(data?.campaignStats ?? []).length === 0 ? (
              <p className="text-xs text-[#5F5F59]">No campaigns sent yet.</p>
            ) : (
              data?.campaignStats.map((c) => (
                <div
                  key={c._id}
                  className="flex items-center justify-between rounded-xl bg-[#F1F1ED] px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium">{c.name}</span>
                  <Badge variant="secondary">
                    {c.stats?.delivered ?? 0}/{c.stats?.targeted ?? 0}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
