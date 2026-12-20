import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Clock, CreditCard } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { apiRequest } from '@/lib/api';

interface BillingStatusPayload {
  subscription: {
    plan: string;
    status: string;
    freeStampAllowance: number;
    freeStampsUsed: number;
    currentPeriodEnd: string;
  };
  isPremium: boolean;
  cardCount: number;
  maxLoyaltyCards: number | null;
  cumulativeStamps: number;
  freeStampAllowance: number;
  upiId?: string;
  paymentInstructions?: string;
  payments: Array<{
    _id: string;
    amountInr: number;
    amountCents: number;
    plan: string;
    status: string;
    paymentReference?: string;
    paidAt?: string;
  }>;
  premiumRequests: Array<{
    _id: string;
    plan: 'three_month' | 'twelve_month';
    amountInr: number;
    paymentReference: string;
    status: 'pending' | 'approved' | 'rejected';
    adminNote?: string;
    createdAt: string;
  }>;
  plans: Array<{
    id: 'free' | 'three_month' | 'twelve_month';
    name: string;
    priceInr: number;
    maxLoyaltyCards: number | null;
    stampLimit: number | null;
    description: string;
  }>;
}

export function BillingPage({ embedded = false }: { embedded?: boolean }) {
  const queryClient = useQueryClient();
  const [selectedPlan, setSelectedPlan] = useState<'three_month' | 'twelve_month' | null>(null);
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['billing-status'],
    queryFn: () => apiRequest<BillingStatusPayload>('/billing/status'),
  });

  async function submitPremiumRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlan) return;
    setSubmitting(true);
    setNotice(null);
    try {
      await apiRequest('/billing/request-premium', {
        method: 'POST',
        body: JSON.stringify({
          plan: selectedPlan,
          paymentReference: paymentRef.trim(),
          paymentNote: paymentNote.trim(),
        }),
      });
      setSelectedPlan(null);
      setPaymentRef('');
      setPaymentNote('');
      setNotice({
        ok: true,
        text: 'Upgrade request submitted! Our admin will verify your payment and activate your plan shortly.',
      });
      await queryClient.invalidateQueries({ queryKey: ['billing-status'] });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Request failed' });
    } finally {
      setSubmitting(false);
    }
  }

  if (isError) {
    return (
      <Card className="mx-auto max-w-lg space-y-3 border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-semibold text-rose-800">
          {error instanceof Error ? error.message : 'Failed to load billing details.'}
        </p>
        <div>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  if (isLoading || !data) {
    return <div className="py-12 text-center text-sm text-[#5F5F59]">Loading billing details…</div>;
  }

  const selectedPlanInfo = selectedPlan
    ? data.plans.find((p) => p.id === selectedPlan)
    : undefined;

  const stampsUsed = Math.max(data.subscription.freeStampsUsed, data.cumulativeStamps);
  const pct = Math.min(100, Math.round((stampsUsed / Math.max(1, data.freeStampAllowance)) * 100));
  const pendingRequest = data.premiumRequests.find((r) => r.status === 'pending');

  function getPlanFeatures(p: BillingStatusPayload['plans'][number]): string[] {
    if (p.id === 'free') {
      return [
        `${p.maxLoyaltyCards ?? 1} loyalty card max`,
        `${p.stampLimit ?? 100} cumulative stamps total`,
        'QR joining page & counter scanner',
        'Basic customer list',
      ];
    }

    const base = [
      'Unlimited loyalty cards',
      'Unlimited stamps (no cap)',
      'Full customer data, CRM profiles & notes',
      'Analytics dashboards & CSV exports',
      'Events with bonus-stamp QR cards',
      'Custom rewards & QR voucher redemption',
      'Referral program tracking',
      'Staff accounts & role permissions',
      'Google Wallet pass integration',
      'Real-time notifications center',
    ];

    if (p.id === 'twelve_month') {
      const threeMonth = data?.plans.find((pl) => pl.id === 'three_month');
      const savings = threeMonth ? threeMonth.priceInr * 4 - p.priceInr : 997;
      if (savings > 0) {
        base.push(`Save ₹${savings.toLocaleString('en-IN')}/year vs 3-month plan`);
      }
      base.push('Priority support');
    }

    return base;
  }

  return (
    <div className="space-y-6">
      {!embedded && (
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Billing & Subscription</h1>
          <p className="mt-1 text-sm text-[#5F5F59]">
            Free plan includes 1 loyalty card & 100 cumulative stamps. Upgrade anytime for unlimited access.
          </p>
        </div>
      )}

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            notice.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-rose-300 bg-rose-50 text-rose-800'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* Current Usage Card */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#5F5F59]">Current Plan</p>
            <h2 className="mt-1 font-display text-2xl font-extrabold capitalize">
              {data.isPremium ? data.subscription.plan.replace('_', ' ') + ' Premium' : 'Free Plan'}
            </h2>
            {data.isPremium && (
              <p className="text-xs text-[#5F5F59]">
                Active until {new Date(data.subscription.currentPeriodEnd).toLocaleDateString()}
              </p>
            )}
          </div>
          <Badge variant={data.isPremium ? 'success' : 'warning'}>{data.subscription.status}</Badge>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-[#F4F3EE] p-4">
            <p className="text-xs font-semibold text-[#5F5F59]">Loyalty Cards Created</p>
            <p className="mt-1 font-display text-2xl font-extrabold">
              {data.cardCount} / {data.maxLoyaltyCards ?? 'Unlimited'}
            </p>
          </div>
          <div className="rounded-xl bg-[#F4F3EE] p-4">
            <p className="text-xs font-semibold text-[#5F5F59]">Cumulative Stamps Awarded</p>
            <p className="mt-1 font-display text-2xl font-extrabold">
              {stampsUsed} / {data.isPremium ? 'Unlimited' : data.freeStampAllowance}
            </p>
            {!data.isPremium && (
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
                <div className="h-full bg-[#111111]" style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Plans Grid */}
      <div className="grid gap-4 md:grid-cols-3">
        {data.plans.map((p) => {
          const isCurrent =
            (p.id === 'free' && !data.isPremium) ||
            (data.isPremium && data.subscription.plan === p.id);
          const isThisPlanPending = pendingRequest?.plan === p.id;
          const isOtherPlanPending = Boolean(pendingRequest) && pendingRequest?.plan !== p.id;
          const features = getPlanFeatures(p);
          return (
            <Card
              key={p.id}
              className={`flex flex-col justify-between p-6 ${
                p.id === 'twelve_month' ? 'border-2 border-[#111111] bg-[#B8F000]/20' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <p className="font-display text-lg font-extrabold">{p.name}</p>
                  {p.id === 'twelve_month' && <Badge variant="primary">Best Value</Badge>}
                </div>
                <p className="mt-3 font-display text-4xl font-extrabold">
                  ₹{p.priceInr.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-xs text-[#5F5F59]">{p.description}</p>
                <ul className="mt-4 space-y-2 text-xs font-medium text-[#111111]">
                  {features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5">
                {isCurrent ? (
                  <Button variant="outline" className="w-full" disabled>
                    Current Plan
                  </Button>
                ) : isThisPlanPending ? (
                  <Button
                    variant="outline"
                    className="w-full border-amber-300 bg-amber-50 text-amber-800 disabled:opacity-100"
                    disabled
                  >
                    <Clock className="h-4 w-4" />
                    Pending Verification
                  </Button>
                ) : p.id !== 'free' ? (
                  <Button
                    variant="primary"
                    className="w-full"
                    disabled={isOtherPlanPending}
                    onClick={() => setSelectedPlan(p.id as 'three_month' | 'twelve_month')}
                  >
                    <CreditCard className="h-4 w-4" />
                    {isOtherPlanPending ? 'Request Pending' : `Request ${p.name}`}
                  </Button>
                ) : null}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Request & Payment History */}
      {data.premiumRequests.length > 0 && (
        <Card className="p-5">
          <h3 className="mb-3 font-display text-lg font-bold">Your Upgrade Requests</h3>
          <div className="space-y-2 text-xs">
            {data.premiumRequests.map((r) => (
              <div key={r._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F4F3EE] p-3">
                <div>
                  <p className="font-bold">
                    {r.plan === 'twelve_month' ? '12-Month' : '3-Month'} Premium (₹{r.amountInr})
                  </p>
                  <p className="font-mono text-[11px] text-[#5F5F59]">Ref: {r.paymentReference}</p>
                  {r.status === 'rejected' && r.adminNote && (
                    <p className="text-rose-700">Reason: {r.adminNote}</p>
                  )}
                </div>
                <Badge
                  variant={r.status === 'approved' ? 'success' : r.status === 'rejected' ? 'danger' : 'warning'}
                >
                  {r.status}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        title={
          selectedPlanInfo
            ? `Request ${selectedPlan === 'twelve_month' ? '12-Month' : '3-Month'} (₹${selectedPlanInfo.priceInr.toLocaleString('en-IN')}) Premium`
            : 'Request Premium'
        }
      >
        <form onSubmit={submitPremiumRequest} className="space-y-4">
          <div className="rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] p-3 text-xs">
            {data.upiId && (
              <p className="font-bold text-[#111111]">
                UPI ID: <span className="font-mono">{data.upiId}</span>
              </p>
            )}
            <p className="mt-1 text-[#5F5F59]">{data.paymentInstructions}</p>
          </div>
          <Input
            label="Payment UTR / Transaction Reference ID *"
            required
            minLength={4}
            placeholder="e.g. 432198765432"
            value={paymentRef}
            onChange={(e) => setPaymentRef(e.target.value)}
          />
          <Input
            label="Note (optional)"
            placeholder="Paid via PhonePe / GPay"
            value={paymentNote}
            onChange={(e) => setPaymentNote(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSelectedPlan(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              Submit Request for Verification
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
