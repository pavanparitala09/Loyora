import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Building2, ClipboardCheck, IndianRupee } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { apiRequest } from '@/lib/api';

interface AdminOverviewPayload {
  businessStats: {
    totalBusinesses: number;
    totalFreeBusinesses: number;
    totalPremiumBusinesses: number;
    activeBusinesses: number;
    suspendedBusinesses: number;
  };
  subscriptionStats: {
    pendingRequests: number;
    activeSubscriptions: number;
    expiredSubscriptions: number;
    expiringSoon: number;
    threeMonthSubscriptions: number;
    twelveMonthSubscriptions: number;
  };
  revenueStats: {
    totalVerifiedRevenueInr: number;
    revenueThisMonthInr: number;
    successfulPayments: number;
    threeMonthRevenueInr: number;
    twelveMonthRevenueInr: number;
  };
  recentActivity: {
    recentBusinesses: Array<{
      _id: string;
      name: string;
      status: string;
      createdAt: string;
      ownerId?: { name?: string; email?: string };
    }>;
    latestRequests: Array<{
      _id: string;
      plan: string;
      amountInr: number;
      status: string;
      createdAt: string;
      businessId?: { name?: string };
    }>;
    recentlyApproved: Array<{ _id: string; plan: string; amountInr: number; businessId?: { name?: string }; reviewedAt?: string }>;
    recentlyRejected: Array<{ _id: string; plan: string; adminNote?: string; businessId?: { name?: string }; reviewedAt?: string }>;
    recentlyExpired: Array<{ _id: string; plan: string; businessId?: { name?: string }; currentPeriodEnd?: string }>;
  };
}

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function AdminOverviewPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiRequest<AdminOverviewPayload>('/admin/overview'),
  });

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#5F5F59]">Loading platform overview…</div>;
  }

  if (isError || !data) {
    return (
      <Card className="mx-auto max-w-lg space-y-3 border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-semibold text-rose-800">
          {error instanceof Error ? error.message : 'Failed to load platform overview.'}
        </p>
        <div>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  const { businessStats: bs, subscriptionStats: ss, revenueStats: rs, recentActivity: ra } = data;

  return (
    <div className="space-y-6">
      <div className="rounded-[24px] bg-[#111111] p-6 text-white">
        <p className="text-xs font-bold uppercase tracking-wider text-[#B8F000]">Platform Admin</p>
        <h1 className="font-display mt-1 text-3xl font-extrabold">Overview & Revenue</h1>
        <p className="mt-1 text-sm text-white/70">
          Real-time metrics across all registered businesses, premium requests, and verified payments.
        </p>
      </div>

      {/* Business Statistics */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#5F5F59]">
          <Building2 className="h-4 w-4" /> Business Statistics
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { label: 'Total Registered', value: bs.totalBusinesses, bg: 'bg-[#B8F000]' },
            { label: 'Free Plan', value: bs.totalFreeBusinesses, bg: 'bg-white' },
            { label: 'Premium Plan', value: bs.totalPremiumBusinesses, bg: 'bg-[#C5EBCF]' },
            { label: 'Active', value: bs.activeBusinesses, bg: 'bg-white' },
            { label: 'Suspended', value: bs.suspendedBusinesses, bg: 'bg-rose-50' },
          ].map((k) => (
            <div key={k.label} className={`rounded-2xl border border-[#E3E3DD] p-4 ${k.bg}`}>
              <p className="text-xs font-semibold text-[#5F5F59]">{k.label}</p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[#111111]">{k.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Subscription Statistics */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#5F5F59]">
          <ClipboardCheck className="h-4 w-4" /> Subscription Statistics
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          {[
            { label: 'Pending Requests', value: ss.pendingRequests, highlight: ss.pendingRequests > 0 },
            { label: 'Active Subs', value: ss.activeSubscriptions },
            { label: 'Expired Subs', value: ss.expiredSubscriptions },
            { label: 'Expiring Soon (14d)', value: ss.expiringSoon },
            { label: '3-Month Plan', value: ss.threeMonthSubscriptions },
            { label: '12-Month Plan', value: ss.twelveMonthSubscriptions },
          ].map((k) => (
            <Card key={k.label} className={`p-4 ${k.highlight ? 'border-amber-400 bg-amber-50' : ''}`}>
              <p className="text-[11px] font-bold uppercase text-[#5F5F59]">{k.label}</p>
              <p className="mt-1 font-display text-2xl font-extrabold">{k.value}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Revenue Statistics */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#5F5F59]">
          <IndianRupee className="h-4 w-4" /> Revenue Statistics (Verified)
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Card className="bg-[#111111] p-4 text-white">
            <p className="text-xs text-white/70">Total Verified Revenue</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-[#B8F000]">
              {inr(rs.totalVerifiedRevenueInr)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-[#5F5F59]">Revenue This Month</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{inr(rs.revenueThisMonthInr)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-[#5F5F59]">Successful Payments</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{rs.successfulPayments}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-[#5F5F59]">3-Month Revenue</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{inr(rs.threeMonthRevenueInr)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-[#5F5F59]">12-Month Revenue</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{inr(rs.twelveMonthRevenueInr)}</p>
          </Card>
        </div>
      </section>

      {/* Recent Activity */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold">Recently Registered Businesses</h3>
            <Link to="/admin/businesses" className="text-xs font-bold underline">
              View all →
            </Link>
          </div>
          <div className="space-y-2">
            {ra.recentBusinesses.length === 0 ? (
              <p className="text-xs text-[#5F5F59]">No businesses registered yet.</p>
            ) : (
              ra.recentBusinesses.map((b) => (
                <Link
                  key={b._id}
                  to={`/admin/businesses/${b._id}`}
                  className="flex items-center justify-between rounded-xl bg-[#F4F3EE] px-3 py-2 text-xs hover:bg-[#E8F1E4]"
                >
                  <div>
                    <p className="font-bold text-[#111111]">{b.name}</p>
                    <p className="text-[#5F5F59]">{b.ownerId?.email}</p>
                  </div>
                  <Badge variant={b.status === 'suspended' ? 'danger' : 'success'}>{b.status}</Badge>
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold">Latest Premium Requests</h3>
            <Link to="/admin/requests" className="text-xs font-bold underline">
              Review queue →
            </Link>
          </div>
          <div className="space-y-2">
            {ra.latestRequests.length === 0 ? (
              <p className="text-xs text-[#5F5F59]">No premium requests yet.</p>
            ) : (
              ra.latestRequests.map((r) => (
                <div
                  key={r._id}
                  className="flex items-center justify-between rounded-xl bg-[#F4F3EE] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#111111]">
                      {r.businessId?.name || 'Business'} —{' '}
                      {r.plan === 'twelve_month' ? '12-Month' : '3-Month'} ({inr(r.amountInr)})
                    </p>
                    <p className="text-[#5F5F59]">{new Date(r.createdAt).toLocaleString()}</p>
                  </div>
                  <Badge
                    variant={
                      r.status === 'approved'
                        ? 'success'
                        : r.status === 'rejected'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {r.status}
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
