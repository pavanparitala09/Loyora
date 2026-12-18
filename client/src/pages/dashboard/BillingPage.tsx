import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CreditCard } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { apiRequest } from '@/lib/api';

interface BillingStatusPayload {
  subscription: {
    plan: 'free' | 'starter' | 'unlimited';
    billingCycle: 'monthly' | 'annual';
    status: string;
    freeStampAllowance: number;
    freeStampsUsed: number;
    monthlyStampCount: number;
    currentPeriodEnd: string;
    cancelAtPeriodEnd: boolean;
  };
  payments: Array<{
    _id: string;
    amountCents: number;
    plan: string;
    billingCycle: string;
    status: string;
    externalPaymentId: string;
    createdAt: string;
  }>;
  plans: Array<{
    id: 'free' | 'starter' | 'unlimited';
    name: string;
    monthlyCents: number;
    annualCents: number;
    stampLimit: number | null;
  }>;
  paymentDriver: string;
}

export function BillingPage({ embedded = false }: { embedded?: boolean }) {
  const queryClient = useQueryClient();
  const [annual, setAnnual] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['billing-status'],
    queryFn: () => apiRequest<BillingStatusPayload>('/billing/status'),
  });

  async function subscribe(plan: 'starter' | 'unlimited') {
    setBusyAction(plan);
    setNotice(null);
    try {
      await apiRequest('/billing/subscribe', {
        method: 'POST',
        body: JSON.stringify({ plan, billingCycle: annual ? 'annual' : 'monthly' }),
      });
      setNotice({
        ok: true,
        text: `Plan updated to ${plan} (${annual ? 'annual' : 'monthly'}).`,
      });
      await queryClient.invalidateQueries({ queryKey: ['billing-status'] });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to switch subscription plan',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function cancelSubscription() {
    setBusyAction('cancel');
    setNotice(null);
    try {
      await apiRequest('/billing/cancel', { method: 'POST' });
      setNotice({
        ok: true,
        text: 'Subscription marked to cancel at period end. Existing loyalty data remains intact.',
      });
      await queryClient.invalidateQueries({ queryKey: ['billing-status'] });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to cancel subscription',
      });
    } finally {
      setBusyAction(null);
    }
  }

  const sub = data?.subscription;
  const freePct = sub
    ? Math.min(100, Math.round((sub.freeStampsUsed / Math.max(1, sub.freeStampAllowance)) * 100))
    : 0;

  return (
    <div className="space-y-6">
      {!embedded ? (
        <div>
          <h1 className="font-display text-2xl font-bold">Plan & Billing</h1>
          <p className="text-sm text-[#5F5F59]">
            Manage your subscription, free 100-stamp allowance, and payment history.
          </p>
        </div>
      ) : (
        <p className="text-sm text-[#5F5F59]">
          Track your free stamp allowance, change plans, or view billing invoices.
        </p>
      )}

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.ok
              ? 'border-[#22C55E]/40 bg-[#22C55E]/15 text-[#166534]'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {isError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span>Unable to load billing information.</span>
          <button type="button" onClick={() => void refetch()} className="font-bold underline">
            Retry
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-white/70" />
      ) : (
        <>
          {sub && (
            <Card className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#5F5F59]">Current Plan</p>
                  <div className="mt-1 flex items-center gap-2.5">
                    <h2 className="font-display text-2xl font-bold capitalize">{sub.plan}</h2>
                    <Badge variant={sub.status === 'active' ? 'success' : 'warning'}>
                      {sub.cancelAtPeriodEnd ? 'Cancels soon' : sub.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#5F5F59]">
                    Monthly stamps issued: {sub.monthlyStampCount}
                  </p>
                </div>

                {sub.plan !== 'free' && !sub.cancelAtPeriodEnd && (
                  <Button
                    variant="danger"
                    size="sm"
                    isLoading={busyAction === 'cancel'}
                    onClick={() => void cancelSubscription()}
                  >
                    Cancel Subscription
                  </Button>
                )}
              </div>

              {sub.plan === 'free' && (
                <div className="mt-5 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#5F5F59]">Free Usage Allowance</span>
                    <span className="font-semibold">
                      {sub.freeStampsUsed} / {sub.freeStampAllowance} stamps
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F1ED]">
                    <div
                      className="h-full rounded-full bg-[#B8F000]"
                      style={{ width: `${freePct}%` }}
                    />
                  </div>
                </div>
              )}
            </Card>
          )}

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={!annual ? 'primary' : 'outline'}
              onClick={() => setAnnual(false)}
            >
              Monthly
            </Button>
            <Button
              size="sm"
              variant={annual ? 'primary' : 'outline'}
              onClick={() => setAnnual(true)}
            >
              Annual
            </Button>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {(data?.plans ?? [])
              .filter((p) => p.id !== 'free')
              .map((plan) => (
                <Card key={plan.id} className="flex flex-col justify-between p-6">
                  <div>
                    <h3 className="text-lg font-bold">{plan.name}</h3>
                    <p className="mt-2 font-display text-3xl font-extrabold">
                      ${((annual ? plan.annualCents : plan.monthlyCents) / 100).toFixed(2)}
                      <span className="text-xs font-normal text-[#5F5F59]">
                        {annual ? ' / year' : ' / month'}
                      </span>
                    </p>
                    <p className="mt-2 flex items-center gap-2 text-xs text-[#5F5F59]">
                      <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                      {plan.stampLimit
                        ? `${plan.stampLimit} stamps / month`
                        : 'Unlimited stamps & locations'}
                    </p>
                  </div>
                  <Button
                    className="mt-6 w-full"
                    variant={plan.id === 'unlimited' ? 'primary' : 'outline'}
                    isLoading={busyAction === plan.id}
                    onClick={() => void subscribe(plan.id as 'starter' | 'unlimited')}
                  >
                    <CreditCard className="h-4 w-4" />
                    {sub?.plan === plan.id ? `Active (${plan.name})` : `Switch to ${plan.name}`}
                  </Button>
                </Card>
              ))}
          </div>

          <Card className="p-6">
            <h3 className="font-semibold">Billing & Payment History</h3>
            <div className="mt-4 space-y-2">
              {(data?.payments ?? []).length === 0 ? (
                <p className="text-xs text-[#5F5F59]">No payments recorded yet.</p>
              ) : (
                data?.payments.map((p) => (
                  <div
                    key={p._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F4F3EE] px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold capitalize">
                        {p.plan} ({p.billingCycle})
                      </span>
                      <span className="ml-2 font-mono text-[#5F5F59]">{p.externalPaymentId}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold">${(p.amountCents / 100).toFixed(2)}</span>
                      <Badge variant="success">{p.status}</Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
