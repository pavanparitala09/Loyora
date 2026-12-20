import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, Eye, FileText } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { apiRequest, buildApiUrl, getAccessToken } from '@/lib/api';

export function AdminSubscriptionsPage() {
  const { data: subs = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-subscriptions'],
    queryFn: () =>
      apiRequest<
        Array<{
          _id: string;
          plan: string;
          status: string;
          isPremiumActive: boolean;
          freeStampsUsed: number;
          freeStampAllowance: number;
          currentPeriodEnd: string;
          businessId?: { name?: string; contactEmail?: string };
        }>
      >('/admin/subscriptions'),
  });

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Premium Subscriptions</h1>
      <Card className="overflow-x-auto p-0">
        {isLoading ? (
          <p className="py-10 text-center text-sm text-[#5F5F59]">Loading subscriptions…</p>
        ) : isError ? (
          <div className="space-y-3 p-8 text-center">
            <p className="text-sm font-semibold text-rose-800">
              {error instanceof Error ? error.message : 'Failed to load subscriptions.'}
            </p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        ) : subs.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#5F5F59]">No subscriptions found.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E3E3DD] bg-[#F4F3EE] uppercase text-[#5F5F59]">
              <tr>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Free Stamps Used</th>
                <th className="px-4 py-3">Period Ends</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E3DD] bg-white">
              {subs.map((s) => (
                <tr key={s._id}>
                  <td className="px-4 py-3">
                    <p className="font-bold">{s.businessId?.name || 'Business'}</p>
                    <p className="text-[11px] text-[#5F5F59]">{s.businessId?.contactEmail}</p>
                  </td>
                  <td className="px-4 py-3 capitalize font-semibold">
                    {s.plan.replace('_', ' ')}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        s.isPremiumActive
                          ? 'success'
                          : s.status === 'expired' || s.status === 'trial_exhausted'
                            ? 'danger'
                            : 'default'
                      }
                    >
                      {s.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {s.freeStampsUsed} / {s.freeStampAllowance}
                  </td>
                  <td className="px-4 py-3">
                    {s.plan === 'free' ? '—' : new Date(s.currentPeriodEnd).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

interface AdminPaymentRow {
  _id: string;
  externalPaymentId: string;
  businessName: string;
  ownerEmail: string;
  ownerName?: string;
  plan: string;
  amountInr: number;
  amountCents: number;
  paymentReference?: string;
  status: string;
  paidAt: string;
  approvedAt: string;
  approvedByEmail?: string;
  hasProof: boolean;
  proofFileName?: string;
  proofMimeType?: string;
  adminNote?: string;
  premiumRequestId?: string | null;
  subscriptionId?: string | null;
}

export function AdminPaymentsPage() {
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('succeeded');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [selected, setSelected] = useState<AdminPaymentRow | null>(null);
  const [proofBlobUrl, setProofBlobUrl] = useState<string | null>(null);
  const [proofLoading, setProofLoading] = useState(false);

  const queryParams = new URLSearchParams();
  if (search.trim()) queryParams.set('search', search.trim());
  if (planFilter !== 'all') queryParams.set('plan', planFilter);
  if (statusFilter !== 'all') queryParams.set('status', statusFilter);
  if (dateFrom) queryParams.set('dateFrom', dateFrom);
  if (dateTo) queryParams.set('dateTo', dateTo);
  if (minAmount) queryParams.set('minAmount', minAmount);
  const qs = queryParams.toString();

  const { data: payments = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-payments', qs],
    queryFn: () =>
      apiRequest<AdminPaymentRow[]>(`/admin/payments${qs ? `?${qs}` : ''}`),
  });

  useEffect(() => {
    let active = true;
    let currentUrl: string | null = null;
    if (selected?.hasProof) {
      setProofLoading(true);
      void fetch(buildApiUrl(`/admin/payments/${selected._id}/proof`), {
        headers: { Authorization: `Bearer ${getAccessToken() ?? ''}` },
        credentials: 'include',
      })
        .then(async (res) => {
          if (!res.ok) return null;
          return res.blob();
        })
        .then((blob) => {
          if (!active || !blob) return;
          currentUrl = URL.createObjectURL(blob);
          setProofBlobUrl(currentUrl);
        })
        .finally(() => {
          if (active) setProofLoading(false);
        });
    } else {
      setProofBlobUrl(null);
      setProofLoading(false);
    }
    return () => {
      active = false;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [selected]);

  async function exportCsv() {
    const res = await fetch(buildApiUrl(`/admin/payments/export${qs ? `?${qs}` : ''}`), {
      headers: { Authorization: `Bearer ${getAccessToken() ?? ''}` },
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'payments-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Payments & Records</h1>
          <p className="text-sm text-[#5F5F59]">
            Verified payment ledger with private proof previews, search, date filters, and safe CSV export.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void exportCsv()}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Search & Filters */}
      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-6">
          <div className="md:col-span-2">
            <Input
              placeholder="Search business, email, UTR, payment ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter by plan"
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className="h-10 rounded-xl border border-[#E3E3DD] bg-white px-3 text-xs font-semibold text-[#111111]"
          >
            <option value="all">All Plans</option>
            <option value="three_month">3-Month (₹999)</option>
            <option value="twelve_month">12-Month (₹2,999)</option>
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-[#E3E3DD] bg-white px-3 text-xs font-semibold text-[#111111]"
          >
            <option value="all">All Statuses</option>
            <option value="succeeded">Approved / Succeeded</option>
            <option value="refunded">Refunded</option>
          </select>
          <Input
            type="date"
            aria-label="From date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <Input
            type="date"
            aria-label="To date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#5F5F59]">
          <div className="flex items-center gap-2">
            <span>Min ₹:</span>
            <input
              type="number"
              min={0}
              placeholder="0"
              value={minAmount}
              onChange={(e) => setMinAmount(e.target.value)}
              className="h-8 w-24 rounded-lg border border-[#E3E3DD] bg-white px-2 text-xs text-[#111111]"
            />
          </div>
          <span>{payments.length} record{payments.length === 1 ? '' : 's'}</span>
          {(search || planFilter !== 'all' || dateFrom || dateTo || minAmount) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPlanFilter('all');
                setStatusFilter('succeeded');
                setDateFrom('');
                setDateTo('');
                setMinAmount('');
              }}
              className="font-bold text-[#111111] underline"
            >
              Reset filters
            </button>
          )}
        </div>
      </Card>

      <Card className="overflow-x-auto p-0">
        {isLoading ? (
          <p className="py-10 text-center text-sm text-[#5F5F59]">Loading payments…</p>
        ) : isError ? (
          <div className="space-y-3 p-8 text-center">
            <p className="text-sm font-semibold text-rose-800">
              {error instanceof Error ? error.message : 'Failed to load payment records.'}
            </p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        ) : payments.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#5F5F59]">No matching payment records found.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E3E3DD] bg-[#F4F3EE] uppercase text-[#5F5F59]">
              <tr>
                <th className="px-4 py-3">Payment ID</th>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Ref / UTR</th>
                <th className="px-4 py-3">Approved</th>
                <th className="px-4 py-3">Proof</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E3DD] bg-white">
              {payments.map((p) => (
                <tr key={p._id} className="hover:bg-[#F4F3EE]/50">
                  <td className="px-4 py-3 font-mono text-[11px]">{p.externalPaymentId}</td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#111111]">{p.businessName}</p>
                    <p className="text-[11px] text-[#5F5F59]">{p.ownerEmail}</p>
                  </td>
                  <td className="px-4 py-3 capitalize">{p.plan.replace('_', ' ')}</td>
                  <td className="px-4 py-3 font-mono font-bold">
                    ₹{p.amountInr.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 font-mono">{p.paymentReference || '—'}</td>
                  <td className="px-4 py-3">
                    <p>{new Date(p.approvedAt).toLocaleDateString()}</p>
                    <p className="text-[11px] text-[#5F5F59]">{p.approvedByEmail || 'Admin'}</p>
                  </td>
                  <td className="px-4 py-3">
                    {p.hasProof ? (
                      <Badge variant="success">Uploaded</Badge>
                    ) : (
                      <Badge variant="default">None</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" onClick={() => setSelected(p)}>
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Payment ${selected.externalPaymentId}` : 'Payment Details'}
        className="max-w-xl"
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-3 rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] p-4 sm:grid-cols-2">
              <div>
                <p className="text-[#5F5F59]">Business</p>
                <p className="font-bold text-[#111111]">{selected.businessName}</p>
              </div>
              <div>
                <p className="text-[#5F5F59]">Owner Email</p>
                <p className="font-bold text-[#111111]">{selected.ownerEmail}</p>
              </div>
              <div>
                <p className="text-[#5F5F59]">Plan</p>
                <p className="font-bold capitalize">{selected.plan.replace('_', ' ')}</p>
              </div>
              <div>
                <p className="text-[#5F5F59]">Amount</p>
                <p className="font-mono font-bold">₹{selected.amountInr.toLocaleString('en-IN')}</p>
              </div>
              <div>
                <p className="text-[#5F5F59]">Transaction Ref / UTR</p>
                <p className="font-mono font-bold">{selected.paymentReference || '—'}</p>
              </div>
              <div>
                <p className="text-[#5F5F59]">Approved By</p>
                <p className="font-bold">{selected.approvedByEmail || 'Admin'}</p>
              </div>
              <div>
                <p className="text-[#5F5F59]">Payment Date</p>
                <p>{new Date(selected.paidAt).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-[#5F5F59]">Approval Timestamp</p>
                <p>{new Date(selected.approvedAt).toLocaleString()}</p>
              </div>
            </div>

            {selected.adminNote && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="font-bold text-amber-900">Internal Admin Note (Private)</p>
                <p className="mt-1 text-amber-800">{selected.adminNote}</p>
              </div>
            )}

            <div className="space-y-2">
              <p className="font-bold text-[#111111]">Payment Proof (Private Admin-Only)</p>
              {!selected.hasProof ? (
                <p className="text-[#5F5F59]">No proof file attached to this record.</p>
              ) : proofLoading ? (
                <p className="text-[#5F5F59]">Loading secure proof preview…</p>
              ) : proofBlobUrl ? (
                selected.proofMimeType?.startsWith('image/') ? (
                  <img
                    src={proofBlobUrl}
                    alt={selected.proofFileName || 'Payment proof'}
                    className="max-h-72 w-full rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] object-contain"
                  />
                ) : (
                  <a
                    href={proofBlobUrl}
                    download={selected.proofFileName || 'payment-proof.pdf'}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] px-4 py-2.5 font-semibold text-[#111111] hover:bg-[#E8F1E4]"
                  >
                    <FileText className="h-4 w-4" />
                    Download {selected.proofFileName || 'payment-proof.pdf'}
                  </a>
                )
              ) : (
                <p className="text-rose-600">Unable to load payment proof file.</p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function AdminActivityLogsPage() {
  const { data: logs = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-activity-logs'],
    queryFn: () =>
      apiRequest<
        Array<{
          _id: string;
          action: string;
          resourceType: string;
          createdAt: string;
          metadata?: Record<string, unknown>;
          actorUserId?: { email?: string; role?: string };
          businessId?: { name?: string };
        }>
      >('/admin/activity-logs'),
  });

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Activity Logs</h1>
      <Card className="p-5">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-[#5F5F59]">Loading audit logs…</p>
        ) : isError ? (
          <div className="space-y-3 p-6 text-center">
            <p className="text-sm font-semibold text-rose-800">
              {error instanceof Error ? error.message : 'Failed to load activity logs.'}
            </p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        ) : logs.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5F5F59]">No activity logs recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {logs.map((l) => (
              <div
                key={l._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3E3DD] bg-[#F4F3EE]/60 px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-[#111111]">{l.action}</span>
                  <span className="ml-2 text-[#5F5F59]">
                    {l.businessId?.name ? `· ${l.businessId.name}` : ''} · by{' '}
                    {l.actorUserId?.email || 'System'}
                  </span>
                </div>
                <span className="text-[11px] text-[#5F5F59]">
                  {new Date(l.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () =>
      apiRequest<{
        settings: {
          platformName: string;
          supportEmail: string;
          upiId: string;
          paymentInstructions: string;
          freePlanMaxCards: number;
          freePlanMaxStamps: number;
          threeMonthPriceInr: number;
          twelveMonthPriceInr: number;
          maintenanceMode: boolean;
        };
      }>('/admin/settings'),
  });

  const [upiId, setUpiId] = useState('');
  const [paymentInstructions, setPaymentInstructions] = useState('');
  const [threeMonthPrice, setThreeMonthPrice] = useState(999);
  const [twelveMonthPrice, setTwelveMonthPrice] = useState(2999);
  const [freeMaxCards, setFreeMaxCards] = useState(1);
  const [freeMaxStamps, setFreeMaxStamps] = useState(100);
  const [supportEmail, setSupportEmail] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const isDirtyRef = useRef(false);

  const settingsReady = Boolean(data?.settings) && !isLoading;
  const fieldsDisabled = !settingsReady || saving;

  useEffect(() => {
    if (data?.settings && !isDirtyRef.current) {
      const s = data.settings;
      setUpiId(s.upiId || '');
      setPaymentInstructions(s.paymentInstructions || '');
      setThreeMonthPrice(s.threeMonthPriceInr);
      setTwelveMonthPrice(s.twelveMonthPriceInr);
      setFreeMaxCards(s.freePlanMaxCards);
      setFreeMaxStamps(s.freePlanMaxStamps);
      setSupportEmail(s.supportEmail || '');
    }
  }, [data]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!settingsReady || saving) return;
    setSaved(false);
    setSaveError(null);
    setSaving(true);
    try {
      await apiRequest('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          upiId,
          paymentInstructions,
          threeMonthPriceInr: threeMonthPrice,
          twelveMonthPriceInr: twelveMonthPrice,
          freePlanMaxCards: freeMaxCards,
          freePlanMaxStamps: freeMaxStamps,
          supportEmail,
        }),
      });
      isDirtyRef.current = false;
      setSaved(true);
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save platform settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Platform Settings</h1>
      {isError && (
        <Card className="space-y-3 border-rose-200 bg-rose-50 p-5 text-center">
          <p className="text-sm font-semibold text-rose-800">
            {error instanceof Error ? error.message : 'Failed to load platform settings.'}
          </p>
          <div>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        </Card>
      )}
      <Card className="p-6">
        {isLoading ? (
          <p className="mb-4 text-xs text-[#5F5F59]">Loading platform settings…</p>
        ) : null}
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Platform UPI ID (Shown to Business Owners)"
              placeholder="yourname@upi"
              disabled={fieldsDisabled}
              value={upiId}
              onChange={(e) => {
                isDirtyRef.current = true;
                setUpiId(e.target.value);
              }}
            />
            <Input
              label="Support Email"
              disabled={fieldsDisabled}
              value={supportEmail}
              onChange={(e) => {
                isDirtyRef.current = true;
                setSupportEmail(e.target.value);
              }}
            />
          </div>
          <Textarea
            label="Payment Instructions for Premium Requests"
            disabled={fieldsDisabled}
            value={paymentInstructions}
            onChange={(e) => {
              isDirtyRef.current = true;
              setPaymentInstructions(e.target.value);
            }}
          />
          <div className="grid gap-4 sm:grid-cols-4">
            <Input
              label="3-Month Plan (₹)"
              type="number"
              disabled={fieldsDisabled}
              value={threeMonthPrice}
              onChange={(e) => {
                isDirtyRef.current = true;
                setThreeMonthPrice(Number(e.target.value));
              }}
            />
            <Input
              label="12-Month Plan (₹)"
              type="number"
              disabled={fieldsDisabled}
              value={twelveMonthPrice}
              onChange={(e) => {
                isDirtyRef.current = true;
                setTwelveMonthPrice(Number(e.target.value));
              }}
            />
            <Input
              label="Free Max Cards"
              type="number"
              min={1}
              disabled={fieldsDisabled}
              value={freeMaxCards}
              onChange={(e) => {
                isDirtyRef.current = true;
                setFreeMaxCards(Number(e.target.value));
              }}
            />
            <Input
              label="Free Max Stamps"
              type="number"
              min={10}
              max={10000}
              disabled={fieldsDisabled}
              value={freeMaxStamps}
              onChange={(e) => {
                isDirtyRef.current = true;
                setFreeMaxStamps(Number(e.target.value));
              }}
            />
          </div>
          {saveError && (
            <p className="text-xs font-bold text-rose-700">{saveError}</p>
          )}
          {saved && (
            <p className="text-xs font-bold text-emerald-700">Platform settings saved.</p>
          )}
          <Button type="submit" variant="primary" disabled={fieldsDisabled} isLoading={saving}>
            <Check className="h-4 w-4" />
            Save Platform Settings
          </Button>
        </form>
      </Card>
    </div>
  );
}
