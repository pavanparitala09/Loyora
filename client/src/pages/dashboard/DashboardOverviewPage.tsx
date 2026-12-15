import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Users,
  Sparkles,
  Footprints,
  Gift,
  DollarSign,
  TrendingUp,
  Palette,
  QrCode,
  MonitorSmartphone,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { apiRequest } from '@/lib/api';

interface OverviewPayload {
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
    customerName: string;
    staffName?: string;
    detail?: string;
    createdAt: string;
  }>;
}

export function DashboardOverviewPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: () => apiRequest<OverviewPayload>('/analytics/overview'),
  });

  const kpis = data?.kpis;

  const statCards = [
    {
      label: 'Total Customers',
      value: kpis?.totalCustomers ?? 0,
      icon: Users,
      accent: 'text-[#111111]',
    },
    {
      label: 'New Regulars (3+ Visits)',
      value: kpis?.newRegulars ?? 0,
      icon: Sparkles,
      accent: 'text-[#111111]',
    },
    {
      label: 'Total Visits',
      value: kpis?.totalVisits ?? 0,
      icon: Footprints,
      accent: 'text-[#22C55E]',
    },
    {
      label: 'Rewards Redeemed',
      value: kpis?.rewardsRedeemed ?? 0,
      icon: Gift,
      accent: 'text-amber-400',
    },
    {
      label: 'Recovered Customer Revenue',
      value: `$${((kpis?.recoveredCustomerRevenueCents ?? 0) / 100).toFixed(2)}`,
      icon: DollarSign,
      accent: 'text-[#22C55E]',
    },
    {
      label: 'Customer Retention',
      value: `${kpis?.retentionRatePercent ?? 0}%`,
      icon: TrendingUp,
      accent: 'text-[#111111]',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111111] sm:text-3xl">
            Business Overview
          </h1>
          <p className="mt-1 text-sm text-[#5F5F59]">
            Live loyalty metrics aggregated directly from your shop’s MongoDB records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link to="/dashboard/designer">
            <Button variant="outline" size="sm">
              <Palette className="h-4 w-4" />
              Card Designer
            </Button>
          </Link>
          <Link to="/dashboard/counter-kit">
            <Button variant="outline" size="sm">
              <QrCode className="h-4 w-4" />
              Counter Kit
            </Button>
          </Link>
          <Link to="/counter">
            <Button variant="primary" size="sm">
              <MonitorSmartphone className="h-4 w-4" />
              Open Counter Station
            </Button>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="h-28 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {statCards.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.label} className="p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-[#5F5F59]">
                    {item.label}
                  </span>
                  <Icon className={`h-5 w-5 ${item.accent}`} />
                </div>
                <p className="mt-3 font-display text-3xl font-extrabold text-[#111111]">
                  {item.value}
                </p>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Recent Activity</h2>
          <Badge variant="default">{kpis?.activeCards ?? 0} Active Cards</Badge>
        </div>

        {!data?.recentActivity?.length ? (
          <p className="py-8 text-center text-sm text-[#5F5F59]">
            No visits or redemptions recorded yet. Print your Counter Kit QR or open the Counter
            Station to check in your first customer.
          </p>
        ) : (
          <div className="divide-y divide-[#E3E3DD]/70">
            {data.recentActivity.map((act) => (
              <div key={act.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <span className="font-medium text-[#111111]">{act.customerName}</span>{' '}
                  <span className="text-[#5F5F59]">
                    {act.kind === 'visit'
                      ? `checked in${act.staffName ? ` via ${act.staffName}` : ''}`
                      : `redeemed ${act.detail}`}
                  </span>
                </div>
                <span className="text-xs text-[#5F5F59]">
                  {new Date(act.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
