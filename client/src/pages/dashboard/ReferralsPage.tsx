import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Share2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { apiRequest } from '@/lib/api';

interface ReferralPayload {
  summary: { total: number; rewarded: number; pending: number };
  items: Array<{
    _id: string;
    status: string;
    createdAt: string;
    referrerCustomerId?: { firstName?: string; referralCode?: string };
    referredCustomerId?: { firstName?: string; totalVisits?: number };
  }>;
  config: {
    enabled: boolean;
    referrerRewardText: string;
    referredRewardText: string;
    minVisitsToQualify: number;
    maxReferralsPerCustomer: number | null;
    expirationDays: number | null;
  };
}

export function ReferralsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['referrals-hub'],
    queryFn: () => apiRequest<ReferralPayload>('/referrals'),
  });

  const [enabled, setEnabled] = useState(true);
  const [referrerRewardText, setReferrerRewardText] = useState('1 Bonus Stamp');
  const [referredRewardText, setReferredRewardText] = useState('1 Welcome Stamp');
  const [minVisits, setMinVisits] = useState(1);
  const [maxReferrals, setMaxReferrals] = useState('25');
  const [expirationDays, setExpirationDays] = useState('90');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data?.config) {
      setEnabled(data.config.enabled);
      setReferrerRewardText(data.config.referrerRewardText);
      setReferredRewardText(data.config.referredRewardText);
      setMinVisits(data.config.minVisitsToQualify);
      setMaxReferrals(
        data.config.maxReferralsPerCustomer !== null ? String(data.config.maxReferralsPerCustomer) : '',
      );
      setExpirationDays(
        data.config.expirationDays !== null ? String(data.config.expirationDays) : '',
      );
    }
  }, [data]);

  async function saveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    try {
      await apiRequest('/referrals/config', {
        method: 'PATCH',
        body: JSON.stringify({
          enabled,
          referrerRewardText,
          referredRewardText,
          minVisitsToQualify: minVisits,
          maxReferralsPerCustomer: maxReferrals ? Number(maxReferrals) : null,
          expirationDays: expirationDays ? Number(expirationDays) : null,
        }),
      });
      setSavedNotice('Referral program configuration saved.');
      await queryClient.invalidateQueries({ queryKey: ['referrals-hub'] });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6">
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Referral Program</h1>
        <p className="mt-1 text-xs text-[#5F5F59] sm:text-sm">
          Reward loyal customers and their friends when referred walk-ins complete their qualifying visit.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card className="col-span-2 flex flex-col justify-between bg-[#B8F000] p-4 sm:col-span-1">
          <p className="text-[11px] font-bold uppercase text-[#111111]/70">Total Invites</p>
          <p className="mt-1 font-display text-3xl font-extrabold">{data?.summary.total ?? 0}</p>
        </Card>
        <Card className="flex flex-col justify-between p-4">
          <p className="text-[11px] font-bold uppercase text-[#5F5F59]">Rewarded</p>
          <p className="mt-1 font-display text-3xl font-extrabold">{data?.summary.rewarded ?? 0}</p>
        </Card>
        <Card className="flex flex-col justify-between p-4">
          <p className="text-[11px] font-bold uppercase text-[#5F5F59]">Pending Visit</p>
          <p className="mt-1 font-display text-3xl font-extrabold">{data?.summary.pending ?? 0}</p>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="p-5 sm:p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-bold">Referral Rules</h2>
          {savedNotice && (
            <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              {savedNotice}
            </div>
          )}
          <form onSubmit={saveConfig} className="mt-4 space-y-3">
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="accent-[#111111]"
              />
              Enable Customer Referral Program
            </label>
            <Input
              label="Reward for Existing Customer"
              value={referrerRewardText}
              onChange={(e) => setReferrerRewardText(e.target.value)}
            />
            <Input
              label="Reward for New Friend"
              value={referredRewardText}
              onChange={(e) => setReferredRewardText(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Min Qualifying Visits"
                type="number"
                min={1}
                value={minVisits}
                onChange={(e) => setMinVisits(Number(e.target.value))}
              />
              <Input
                label="Max Rewards / Customer"
                type="number"
                min={1}
                value={maxReferrals}
                onChange={(e) => setMaxReferrals(e.target.value)}
              />
            </div>
            <Input
              label="Link Expiration (Days)"
              type="number"
              min={1}
              value={expirationDays}
              onChange={(e) => setExpirationDays(e.target.value)}
            />
            <Button type="submit" variant="primary" isLoading={saving} className="w-full">
              <Check className="h-4 w-4" />
              Save Referral Rules
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6 lg:col-span-7">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold">
            <Share2 className="h-4 w-4" />
            Referral Activity
          </h2>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-[#5F5F59]">Loading referrals…</p>
          ) : !data?.items.length ? (
            <p className="py-8 text-center text-sm text-[#5F5F59]">
              No customer referrals tracked yet. Every member card includes a shareable invite link automatically.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.items.map((ref) => (
                <div
                  key={ref._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3E3DD] bg-[#F4F3EE]/60 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#111111]">
                      {ref.referrerCustomerId?.firstName || 'Member'} invited{' '}
                      {ref.referredCustomerId?.firstName || 'Friend'}
                    </p>
                    <p className="text-[#5F5F59]">
                      Friend visits: {ref.referredCustomerId?.totalVisits ?? 0} ·{' '}
                      {new Date(ref.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant={ref.status === 'rewarded' ? 'success' : 'warning'}>
                    {ref.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
