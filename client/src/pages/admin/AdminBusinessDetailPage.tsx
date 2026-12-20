import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { apiRequest } from '@/lib/api';

interface BusinessDetailPayload {
  business: {
    _id: string;
    name: string;
    slug: string;
    category: string;
    status: 'active' | 'suspended';
    suspendedReason?: string;
    reactivatedReason?: string;
    createdAt: string;
    ownerId?: { name?: string; email?: string; lastLoginAt?: string };
  };
  subscription: {
    plan: string;
    status: string;
    currentPeriodEnd: string;
    history?: Array<{ plan: string; status: string; startedAt: string; endedAt: string; note?: string }>;
  };
  isPremium: boolean;
  programs: Array<{ _id: string; name: string; cardType: string; status?: string; createdAt: string }>;
  customersCount: number;
  totalStampsAwarded: number;
  requests: Array<{
    _id: string;
    plan: string;
    amountInr: number;
    paymentReference: string;
    status: string;
    adminNote?: string;
    createdAt: string;
  }>;
  payments: Array<{
    _id: string;
    plan: string;
    amountInr: number;
    paymentReference?: string;
    status: string;
    paidAt?: string;
  }>;
}

export function AdminBusinessDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-business-detail', id],
    queryFn: () => apiRequest<BusinessDetailPayload>(`/admin/businesses/${id}`),
    enabled: Boolean(id),
  });

  async function toggleStatus(nextStatus: 'active' | 'suspended') {
    if (!id || reason.trim().length < 3) return;
    setBusy(true);
    setStatusError(null);
    try {
      await apiRequest(`/admin/businesses/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, reason: reason.trim() }),
      });
      setReason('');
      await queryClient.invalidateQueries({ queryKey: ['admin-business-detail', id] });
      await queryClient.invalidateQueries({ queryKey: ['admin-businesses'] });
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to update business status.');
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#5F5F59]">Loading business profile…</div>;
  }

  if (isError || !data) {
    return (
      <Card className="mx-auto max-w-lg space-y-3 border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-semibold text-rose-800">
          {error instanceof Error ? error.message : 'Failed to load business profile.'}
        </p>
        <div>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  const { business, subscription, isPremium, programs, customersCount, totalStampsAwarded, requests, payments } = data;

  return (
    <div className="space-y-5">
      <Link
        to="/admin/businesses"
        className="inline-flex items-center gap-1 text-xs font-bold text-[#5F5F59] hover:text-[#111111]"
      >
        <ChevronLeft className="h-4 w-4" /> Back to All Businesses
      </Link>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold">{business.name}</h1>
              <Badge variant={business.status === 'suspended' ? 'danger' : 'success'}>
                {business.status}
              </Badge>
              <Badge variant={isPremium ? 'primary' : 'default'}>
                {isPremium ? subscription.plan.replace('_', ' ') : 'Free Plan'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-[#5F5F59]">
              Owner: <strong>{business.ownerId?.name}</strong> ({business.ownerId?.email}) ·
              Registered {new Date(business.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-[#F4F3EE] p-3.5">
            <p className="text-[11px] font-bold uppercase text-[#5F5F59]">Loyalty Cards</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{programs.length}</p>
          </div>
          <div className="rounded-xl bg-[#F4F3EE] p-3.5">
            <p className="text-[11px] font-bold uppercase text-[#5F5F59]">Total Customers</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{customersCount}</p>
          </div>
          <div className="rounded-xl bg-[#B8F000] p-3.5">
            <p className="text-[11px] font-bold uppercase text-[#111111]/70">Total Stamps</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{totalStampsAwarded}</p>
          </div>
          <div className="rounded-xl bg-[#111111] p-3.5 text-white">
            <p className="text-[11px] font-bold uppercase text-white/70">Plan Ends</p>
            <p className="mt-1 text-sm font-bold">
              {isPremium ? new Date(subscription.currentPeriodEnd).toLocaleDateString() : 'Free Tier'}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-end gap-2 border-t border-[#E3E3DD] pt-4">
          <div className="min-w-[240px] flex-1">
            <Input
              label={`Mandatory reason to ${business.status === 'suspended' ? 'reactivate' : 'suspend'}`}
              placeholder="Enter reason recorded in audit logs…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <Button
            variant={business.status === 'suspended' ? 'primary' : 'danger'}
            isLoading={busy}
            disabled={reason.trim().length < 3}
            onClick={() =>
              void toggleStatus(business.status === 'suspended' ? 'active' : 'suspended')
            }
          >
            {business.status === 'suspended' ? 'Reactivate Business' : 'Suspend Business'}
          </Button>
        </div>
        {statusError && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
            {statusError}
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 font-display text-lg font-bold">Premium Request History</h2>
          {requests.length === 0 ? (
            <p className="text-xs text-[#5F5F59]">No premium requests submitted.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {requests.map((r) => (
                <div key={r._id} className="rounded-xl bg-[#F4F3EE] p-3">
                  <div className="flex justify-between">
                    <span className="font-bold">
                      {r.plan.replace('_', ' ')} — ₹{r.amountInr}
                    </span>
                    <Badge variant={r.status === 'approved' ? 'success' : r.status === 'rejected' ? 'danger' : 'warning'}>
                      {r.status}
                    </Badge>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-[#5F5F59]">Ref: {r.paymentReference}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 font-display text-lg font-bold">Payment History</h2>
          {payments.length === 0 ? (
            <p className="text-xs text-[#5F5F59]">No verified payments recorded.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {payments.map((p) => (
                <div key={p._id} className="flex justify-between rounded-xl bg-[#F4F3EE] p-3">
                  <div>
                    <p className="font-bold">
                      ₹{p.amountInr} · {p.plan.replace('_', ' ')}
                    </p>
                    <p className="font-mono text-[11px] text-[#5F5F59]">{p.paymentReference}</p>
                  </div>
                  <Badge variant="success">{p.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
