import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Gift, Plus, QrCode, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { apiRequest } from '@/lib/api';

interface RewardDoc {
  _id: string;
  programId: string;
  title: string;
  description?: string;
  category: string;
  stampsRequired?: number;
  pointsCost?: number;
  expiresAt?: string | null;
  maxRedemptions?: number | null;
  redemptionsCount: number;
  terms?: string;
  isActive: boolean;
}

interface RedemptionDoc {
  _id: string;
  rewardTitle: string;
  redemptionCode: string;
  status: 'issued' | 'redeemed' | 'cancelled';
  redeemedAt: string;
  customerId?: { firstName?: string; email?: string };
  staffId?: { name?: string };
}

export function RewardsPage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(params.get('create') === '1');
  const [redeemCode, setRedeemCode] = useState('');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('free_product');
  const [stampsRequired, setStampsRequired] = useState(8);
  const [pointsCost, setPointsCost] = useState(100);
  const [expiresAt, setExpiresAt] = useState('');
  const [maxRedemptions, setMaxRedemptions] = useState('');
  const [terms, setTerms] = useState('Valid in-store on regular items.');
  const [programId, setProgramId] = useState('');

  useEffect(() => {
    if (params.get('create') === '1') {
      setModalOpen(true);
      const next = new URLSearchParams(params);
      next.delete('create');
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const { data: programs = [] } = useQuery({
    queryKey: ['loyalty-programs'],
    queryFn: () => apiRequest<Array<{ _id: string; name: string }>>('/loyalty-programs'),
  });

  useEffect(() => {
    if (programs.length > 0 && !programId) setProgramId(programs[0]._id);
  }, [programs, programId]);

  const { data, isLoading } = useQuery({
    queryKey: ['rewards-hub'],
    queryFn: () => apiRequest<{ rewards: RewardDoc[]; redemptions: RedemptionDoc[] }>('/rewards'),
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!programId) {
      setNotice({ ok: false, text: 'Create a loyalty program before adding rewards.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await apiRequest('/rewards', {
        method: 'POST',
        body: JSON.stringify({
          programId,
          title,
          description,
          category,
          stampsRequired,
          pointsCost,
          expiresAt: expiresAt || null,
          maxRedemptions: maxRedemptions ? Number(maxRedemptions) : null,
          terms,
        }),
      });
      setTitle('');
      setDescription('');
      setModalOpen(false);
      setNotice({ ok: true, text: `Reward "${title}" created.` });
      await queryClient.invalidateQueries({ queryKey: ['rewards-hub'] });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Unable to save reward' });
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(r: RewardDoc) {
    await apiRequest(`/rewards/${r._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !r.isActive }),
    });
    await queryClient.invalidateQueries({ queryKey: ['rewards-hub'] });
  }

  async function deleteReward(r: RewardDoc) {
    await apiRequest(`/rewards/${r._id}`, { method: 'DELETE' });
    setNotice({ ok: true, text: `Removed "${r.title}".` });
    await queryClient.invalidateQueries({ queryKey: ['rewards-hub'] });
  }

  async function redeemByCode(e: React.FormEvent) {
    e.preventDefault();
    if (!redeemCode.trim()) return;
    setNotice(null);
    try {
      const res = await apiRequest<{ rewardTitle: string; redemptionCode: string }>(
        '/rewards/redeem-by-qr',
        {
          method: 'POST',
          body: JSON.stringify({ code: redeemCode.trim() }),
        },
      );
      setRedeemCode('');
      setNotice({ ok: true, text: `Fulfilled "${res.rewardTitle}" (${res.redemptionCode}).` });
      await queryClient.invalidateQueries({ queryKey: ['rewards-hub'] });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Redemption failed' });
    }
  }

  const rewards = data?.rewards ?? [];
  const redemptions = data?.redemptions ?? [];
  const activeCount = rewards.filter((r) => r.isActive).length;
  const totalRedeemed = redemptions.filter((r) => r.status === 'redeemed').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Rewards Management</h1>
          <p className="mt-1 text-xs text-[#5F5F59] sm:text-sm">
            Create free items, discounts, or BOGO perks and verify customer reward QR codes.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Reward
        </Button>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            notice.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-rose-300 bg-rose-50 text-rose-800'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* KPI Summary + Quick Voucher Redeem */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-6">
          <Card className="col-span-2 flex flex-col justify-between bg-[#B8F000] p-4 sm:col-span-1">
            <p className="text-[11px] font-bold uppercase text-[#111111]/70">Total Redeemed</p>
            <p className="mt-1 font-display text-3xl font-extrabold">{totalRedeemed}</p>
          </Card>
          <Card className="flex flex-col justify-between p-4">
            <p className="text-[11px] font-bold uppercase text-[#5F5F59]">Active Rewards</p>
            <p className="mt-1 font-display text-3xl font-extrabold">{activeCount}</p>
          </Card>
          <Card className="flex flex-col justify-between p-4">
            <p className="text-[11px] font-bold uppercase text-[#5F5F59]">Inactive</p>
            <p className="mt-1 font-display text-3xl font-extrabold">{rewards.length - activeCount}</p>
          </Card>
        </div>

        <Card className="p-4 lg:col-span-6">
          <form onSubmit={redeemByCode} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Input
                label="Verify & Redeem Reward Code / QR"
                placeholder="Enter voucher code (e.g. EV-8F2A1B)"
                value={redeemCode}
                onChange={(e) => setRedeemCode(e.target.value)}
              />
            </div>
            <Button type="submit" variant="primary">
              <QrCode className="h-4 w-4" />
              Redeem
            </Button>
          </form>
        </Card>
      </div>

      {/* Rewards Catalog */}
      <Card className="p-5 sm:p-6">
        <h2 className="mb-4 font-display text-lg font-bold">Configured Rewards ({rewards.length})</h2>
        {isLoading ? (
          <p className="py-6 text-center text-sm text-[#5F5F59]">Loading rewards…</p>
        ) : rewards.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#5F5F59]">
            No custom rewards added yet. Click &ldquo;Add Reward&rdquo; to publish one.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {rewards.map((r) => (
              <div
                key={r._id}
                className="flex flex-col justify-between rounded-2xl border border-[#E3E3DD] bg-[#F4F3EE]/60 p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Gift className="h-4 w-4 text-[#111111]" />
                      <p className="font-bold text-[#111111]">{r.title}</p>
                    </div>
                    <Badge variant={r.isActive ? 'success' : 'default'}>
                      {r.isActive ? 'Active' : 'Paused'}
                    </Badge>
                  </div>
                  {r.description && <p className="mt-1 text-xs text-[#5F5F59]">{r.description}</p>}
                  <p className="mt-2 text-xs text-[#5F5F59]">
                    Category: <strong className="capitalize">{r.category.replace(/_/g, ' ')}</strong> ·{' '}
                    {r.stampsRequired ? `${r.stampsRequired} stamps` : `${r.pointsCost ?? 0} pts`} ·{' '}
                    {r.redemptionsCount} claimed
                  </p>
                </div>

                <div className="mt-3 flex gap-2 border-t border-[#E3E3DD] pt-2.5">
                  <Button variant="outline" size="sm" onClick={() => void toggleActive(r)}>
                    {r.isActive ? 'Pause' : 'Activate'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void deleteReward(r)}
                    className="text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Redemption History */}
      <Card className="p-5 sm:p-6">
        <h2 className="mb-3 font-display text-lg font-bold">Recent Redemptions</h2>
        {redemptions.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#5F5F59]">No rewards redeemed yet.</p>
        ) : (
          <div className="space-y-2">
            {redemptions.slice(0, 20).map((rd) => (
              <div
                key={rd._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3E3DD] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-[#111111]">
                    {rd.rewardTitle} · <span className="font-mono">{rd.redemptionCode}</span>
                  </p>
                  <p className="text-[#5F5F59]">
                    {rd.customerId?.firstName || 'Customer'} ·{' '}
                    {new Date(rd.redeemedAt).toLocaleString()}
                  </p>
                </div>
                <Badge variant={rd.status === 'redeemed' ? 'success' : 'warning'}>{rd.status}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Reward">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Input
            label="Reward Name"
            required
            placeholder="e.g. Free Iced Latte or 20% Off"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Textarea
            label="Description"
            placeholder="Explain what the customer receives…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Reward Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                { value: 'free_product', label: 'Free Product' },
                { value: 'free_service', label: 'Free Service' },
                { value: 'percent_discount', label: 'Percentage Discount' },
                { value: 'fixed_discount', label: 'Fixed Discount' },
                { value: 'bogo', label: 'Buy One Get One (BOGO)' },
                { value: 'free_upgrade', label: 'Free Upgrade' },
                { value: 'custom', label: 'Custom Reward' },
              ]}
            />
            <Select
              label="Loyalty Program"
              value={programId}
              onChange={(e) => setProgramId(e.target.value)}
              options={programs.map((p) => ({ value: p._id, label: p.name }))}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Required Stamps"
              type="number"
              min={1}
              value={stampsRequired}
              onChange={(e) => setStampsRequired(Number(e.target.value))}
            />
            <Input
              label="Required Points (if Points Card)"
              type="number"
              min={0}
              value={pointsCost}
              onChange={(e) => setPointsCost(Number(e.target.value))}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Expiration Date (optional)"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
            <Input
              label="Max Redemptions (optional)"
              type="number"
              min={1}
              placeholder="Unlimited"
              value={maxRedemptions}
              onChange={(e) => setMaxRedemptions(e.target.value)}
            />
          </div>
          <Input
            label="Terms & Conditions"
            value={terms}
            onChange={(e) => setTerms(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={saving}>
              Save Reward
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
