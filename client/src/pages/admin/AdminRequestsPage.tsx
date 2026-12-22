import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, FileText, Trash2, Upload, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { apiRequest } from '@/lib/api';

interface RequestRow {
  _id: string;
  plan: 'three_month' | 'twelve_month';
  amountInr: number;
  paymentReference: string;
  paymentNote?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  proofFileName?: string;
  createdAt: string;
  businessId?: { _id: string; name?: string };
  ownerUserId?: { name?: string; email?: string };
}

const ALLOWED_PROOF_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'application/pdf'];
const MAX_PROOF_BYTES = 5 * 1024 * 1024;

export function AdminRequestsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('pending');

  // Approve verification modal state
  const [approveTarget, setApproveTarget] = useState<RequestRow | null>(null);
  const [approvePlan, setApprovePlan] = useState<'three_month' | 'twelve_month'>('three_month');
  const [approveAmount, setApproveAmount] = useState(999);
  const [approveRef, setApproveRef] = useState('');
  const [approveNote, setApproveNote] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<RequestRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const activeApproveOpRef = useRef(0);
  const activeRejectOpRef = useRef(0);

  const {
    data: requests = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-requests', filter],
    queryFn: () => apiRequest<RequestRow[]>(`/admin/premium-requests?status=${filter}`),
  });

  const { data: settingsData } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () =>
      apiRequest<{
        settings: {
          threeMonthPriceInr: number;
          twelveMonthPriceInr: number;
        };
      }>('/admin/settings'),
  });

  const threeMonthPrice = settingsData?.settings?.threeMonthPriceInr ?? 999;
  const twelveMonthPrice = settingsData?.settings?.twelveMonthPriceInr ?? 2999;
  const getPlanPrice = (plan: 'three_month' | 'twelve_month') =>
    plan === 'twelve_month' ? twelveMonthPrice : threeMonthPrice;

  function openApproveModal(r: RequestRow) {
    if (busyId) return;
    activeApproveOpRef.current += 1;
    setApproveTarget(r);
    setApprovePlan(r.plan);
    setApproveAmount(typeof r.amountInr === 'number' && r.amountInr > 0 ? r.amountInr : getPlanPrice(r.plan));
    setApproveRef(r.paymentReference || '');
    setApproveNote('');
    clearProofFile();
    setProofError(null);
  }

  function closeApproveModal() {
    if (busyId) return;
    activeApproveOpRef.current += 1;
    setApproveTarget(null);
    clearProofFile();
  }

  function openRejectModal(r: RequestRow) {
    if (busyId) return;
    activeRejectOpRef.current += 1;
    setRejectTarget(r);
    setRejectReason('');
  }

  function closeRejectModal() {
    if (busyId) return;
    activeRejectOpRef.current += 1;
    setRejectTarget(null);
    setRejectReason('');
  }

  function clearProofFile() {
    if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl);
    setProofFile(null);
    setProofPreviewUrl(null);
    setProofError(null);
  }

  function handleProofChange(file: File | null) {
    setProofError(null);
    if (!file) {
      clearProofFile();
      return;
    }
    if (!ALLOWED_PROOF_TYPES.includes(file.type)) {
      setProofError('Only PNG, JPG, JPEG, or PDF files are allowed.');
      return;
    }
    if (file.size > MAX_PROOF_BYTES) {
      setProofError('File size must be 5 MB or less.');
      return;
    }
    if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl);
    setProofFile(file);
    if (file.type.startsWith('image/')) {
      setProofPreviewUrl(URL.createObjectURL(file));
    } else {
      setProofPreviewUrl(null);
    }
  }

  async function submitApprove(e: React.FormEvent) {
    e.preventDefault();
    if (!approveTarget || busyId) return;
    if (approveRef.trim().length < 2) {
      setProofError('Enter a valid transaction reference (min 4 characters).');
      return;
    }
    if (approveAmount <= 0) {
      setProofError('Payment amount must be greater than zero.');
      return;
    }

    const opId = ++activeApproveOpRef.current;
    const targetId = approveTarget._id;
    const targetName = approveTarget.businessId?.name || 'business';
    const targetPlan = approvePlan;
    const targetAmount = approveAmount;
    const targetRef = approveRef.trim();
    const targetNote = approveNote.trim();
    const targetProof = proofFile;

    setBusyId(targetId);
    setNotice(null);
    setProofError(null);
    try {
      const fd = new FormData();
      fd.append('plan', targetPlan);
      fd.append('amountInr', String(targetAmount));
      fd.append('paymentReference', targetRef);
      fd.append('adminNote', targetNote);
      if (targetProof) {
        fd.append('paymentProof', targetProof);
      }

      await apiRequest(`/admin/premium-requests/${targetId}/approve`, {
        method: 'POST',
        body: fd,
      });

      setNotice({
        ok: true,
        text: `Approved ${targetName} for ${targetPlan === 'twelve_month' ? '12-Month' : '3-Month'} Premium (₹${targetAmount}).`,
      });
      if (activeApproveOpRef.current === opId) {
        setApproveTarget(null);
        clearProofFile();
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-requests'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-pending-count'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
    } catch (err) {
      if (activeApproveOpRef.current === opId) {
        setProofError(err instanceof Error ? err.message : 'Approval failed');
      }
    } finally {
      if (activeApproveOpRef.current === opId) {
        setBusyId((cur) => (cur === targetId ? null : cur));
      }
    }
  }

  async function submitReject(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectTarget || busyId) return;
    const opId = ++activeRejectOpRef.current;
    const targetId = rejectTarget._id;
    const targetName = rejectTarget.businessId?.name || 'business';
    const reason = rejectReason.trim();

    setBusyId(targetId);
    try {
      await apiRequest(`/admin/premium-requests/${targetId}/reject`, {
        method: 'POST',
        body: JSON.stringify({ adminNote: reason }),
      });
      setNotice({ ok: true, text: `Rejected request for ${targetName}.` });
      if (activeRejectOpRef.current === opId) {
        setRejectTarget(null);
        setRejectReason('');
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-requests'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-pending-count'] });
    } catch (err) {
      if (activeRejectOpRef.current === opId) {
        setNotice({ ok: false, text: err instanceof Error ? err.message : 'Reject failed' });
      }
    } finally {
      if (activeRejectOpRef.current === opId) {
        setBusyId((cur) => (cur === targetId ? null : cur));
      }
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Premium Requests</h1>
        <p className="text-sm text-[#5F5F59]">
          Verify payment references (UTR / Transaction ID) and optionally attach private payment proofs before activating 3-Month (₹999) or 12-Month (₹2,999) plans.
        </p>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            notice.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-rose-300 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(['pending', 'approved', 'rejected', 'all'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold capitalize ${
              filter === s
                ? 'bg-[#111111] text-white'
                : 'border border-[#E3E3DD] bg-white text-[#5F5F59]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-[#5F5F59]">Loading requests…</p>
        ) : isError ? (
          <Card className="space-y-3 border-rose-200 bg-rose-50 p-6 text-center">
            <p className="text-sm font-semibold text-rose-800">
              {error instanceof Error ? error.message : 'Failed to load premium requests.'}
            </p>
            <div>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          </Card>
        ) : requests.length === 0 ? (
          <Card className="p-8 text-center text-sm text-[#5F5F59]">
            No {filter === 'all' ? '' : filter} premium requests found.
          </Card>
        ) : (
          requests.map((r) => (
            <Card key={r._id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-lg font-bold text-[#111111]">
                    {r.businessId?.name || 'Business'}
                  </p>
                  <Badge variant={r.status === 'approved' ? 'success' : r.status === 'rejected' ? 'danger' : 'warning'}>
                    {r.status}
                  </Badge>
                  <Badge variant="primary">
                    {r.plan === 'twelve_month' ? '12-Month ₹2,999' : '3-Month ₹999'}
                  </Badge>
                  {r.proofFileName && (
                    <Badge variant="default">Proof: {r.proofFileName}</Badge>
                  )}
                </div>
                <p className="text-xs text-[#5F5F59]">
                  Owner: {r.ownerUserId?.name} ({r.ownerUserId?.email}) · Submitted{' '}
                  {new Date(r.createdAt).toLocaleString()}
                </p>
                <p className="text-xs font-mono font-semibold text-[#111111]">
                  Payment Ref / UTR: {r.paymentReference}
                </p>
                {r.paymentNote && <p className="text-xs text-[#5F5F59]">Owner Note: {r.paymentNote}</p>}
                {r.adminNote && r.status !== 'pending' && (
                  <p className="text-xs text-[#5F5F59]">Internal Admin Note: {r.adminNote}</p>
                )}
              </div>

              {r.status === 'pending' && (
                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full sm:w-auto"
                    disabled={Boolean(busyId)}
                    onClick={() => openApproveModal(r)}
                  >
                    <Check className="h-4 w-4" />
                    Verify & Approve
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    className="w-full sm:w-auto"
                    disabled={Boolean(busyId)}
                    onClick={() => openRejectModal(r)}
                  >
                    <X className="h-4 w-4" />
                    Reject
                  </Button>
                </div>
              )}
            </Card>
          ))
        )}
      </div>

      {/* Verification & Proof Upload Approval Modal */}
      <Modal
        open={Boolean(approveTarget)}
        onClose={closeApproveModal}
        title="Verify Payment & Activate Premium"
        className="max-w-xl"
      >
        {approveTarget && (
          <form onSubmit={submitApprove} className="space-y-4">
            <div className="rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] p-3 text-xs space-y-1">
              <p className="font-bold text-[#111111]">{approveTarget.businessId?.name || 'Business'}</p>
              <p className="text-[#5F5F59]">
                Owner: {approveTarget.ownerUserId?.name} ({approveTarget.ownerUserId?.email})
              </p>
              <p className="text-[#5F5F59]">
                Requested: {new Date(approveTarget.createdAt).toLocaleString()} · Status: {approveTarget.status}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Subscription Plan *"
                value={approvePlan}
                onChange={(e) => {
                  const nextPlan = e.target.value as 'three_month' | 'twelve_month';
                  setApprovePlan(nextPlan);
                  setApproveAmount(getPlanPrice(nextPlan));
                }}
                options={[
                  {
                    value: 'three_month',
                    label: `3-Month Premium (₹${threeMonthPrice.toLocaleString('en-IN')})`,
                  },
                  {
                    value: 'twelve_month',
                    label: `12-Month Premium (₹${twelveMonthPrice.toLocaleString('en-IN')})`,
                  },
                ]}
              />
              <Input
                label="Payment Amount (₹) *"
                type="number"
                required
                min={1}
                value={approveAmount}
                onChange={(e) => setApproveAmount(Number(e.target.value))}
              />
            </div>

            <Input
              label="Transaction Reference / UTR *"
              required
              minLength={4}
              maxLength={120}
              value={approveRef}
              onChange={(e) => setApproveRef(e.target.value)}
            />

            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#111111]">
                Payment Proof (PNG, JPG, JPEG, PDF — max 5 MB, private admin-only)
              </p>
              {!proofFile ? (
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#111111]/30 bg-[#F4F3EE] px-4 py-4 text-xs font-semibold text-[#111111] hover:border-[#111111]">
                  <Upload className="h-4 w-4" />
                  <span>Choose payment screenshot or receipt PDF</span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                    className="hidden"
                    onChange={(e) => handleProofChange(e.target.files?.[0] ?? null)}
                  />
                </label>
              ) : (
                <div className="rounded-xl border border-[#E3E3DD] bg-white p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2 font-semibold text-[#111111]">
                      <FileText className="h-4 w-4 shrink-0" />
                      <span className="truncate">{proofFile.name}</span>
                      <span className="shrink-0 text-[#5F5F59]">
                        ({(proofFile.size / 1024).toFixed(0)} KB)
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={clearProofFile}
                      aria-label="Remove payment proof"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                  {proofPreviewUrl && (
                    <img
                      src={proofPreviewUrl}
                      alt="Payment proof preview"
                      className="max-h-44 w-full rounded-lg border border-[#E3E3DD] object-contain bg-[#F4F3EE]"
                    />
                  )}
                </div>
              )}
            </div>

            <div>
              <Textarea
                label="Internal Identification Note (Admin-only)"
                maxLength={500}
                placeholder="e.g. Verified against HDFC bank statement batch #42"
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#5F5F59]">
                Strictly private — never visible to the business owner.
              </p>
            </div>

            {proofError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {proofError}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={Boolean(busyId)}
                onClick={closeApproveModal}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={busyId === approveTarget._id}>
                <Check className="h-4 w-4" />
                Approve & Activate Premium
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Reject Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={closeRejectModal}
        title="Reject Premium Request"
      >
        <form onSubmit={submitReject} className="space-y-4">
          <Input
            label="Rejection Reason *"
            required
            minLength={3}
            placeholder="e.g. Transaction ID not found in bank statement"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={Boolean(busyId)}
              onClick={closeRejectModal}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              isLoading={Boolean(rejectTarget && busyId === rejectTarget._id)}
            >
              Confirm Reject
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
