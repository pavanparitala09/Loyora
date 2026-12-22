import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Search } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { apiRequest } from '@/lib/api';

interface AdminBusinessRow {
  _id: string;
  name: string;
  slug: string;
  ownerName: string;
  ownerEmail: string;
  registrationDate: string;
  plan: string;
  subscriptionStatus: string;
  isPremium: boolean;
  loyaltyCardCount: number;
  totalStampsAwarded: number;
  status: 'active' | 'suspended';
}

export function AdminBusinessesPage() {
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [filter, setFilter] = useState('all');
  const [target, setTarget] = useState<AdminBusinessRow | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const activeOpRef = useRef(0);

  useEffect(() => {
    const q = params.get('search');
    if (q !== null) setSearch(q);
  }, [params]);

  const { data: rows = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-businesses', search, filter],
    queryFn: () =>
      apiRequest<AdminBusinessRow[]>(
        `/admin/businesses?search=${encodeURIComponent(search)}&filter=${filter}`,
      ),
  });

  async function submitStatusChange(e: React.FormEvent) {
    e.preventDefault();
    if (!target || busy) return;
    const opId = ++activeOpRef.current;
    const targetId = target._id;
    const targetName = target.name;
    const nextStatus = target.status === 'suspended' ? 'active' : 'suspended';
    const submittedReason = reason;
    setBusy(true);
    setNotice(null);
    try {
      await apiRequest(`/admin/businesses/${targetId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, reason: submittedReason }),
      });
      setNotice({
        ok: true,
        text: `${targetName} marked ${nextStatus}. Reason logged in activity logs.`,
      });
      if (activeOpRef.current === opId) {
        setTarget(null);
        setReason('');
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-businesses'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    } catch (err) {
      if (activeOpRef.current === opId) {
        setNotice({ ok: false, text: err instanceof Error ? err.message : 'Action failed' });
      }
    } finally {
      if (activeOpRef.current === opId) {
        setBusy(false);
      }
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">All Businesses</h1>
        <p className="text-sm text-[#5F5F59]">
          Manage every registered business account, plan tier, card count, and suspension status.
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

      <Card className="space-y-4 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5F5F59]" />
            <input
              type="search"
              placeholder="Search business name, owner name, or owner email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] pr-3 pl-9 text-xs"
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(['all', 'free', 'premium', 'active', 'suspended'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold capitalize ${
                  filter === f
                    ? 'bg-[#111111] text-white'
                    : 'border border-[#E3E3DD] bg-white text-[#5F5F59]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <p className="py-8 text-center text-sm text-[#5F5F59]">Loading businesses…</p>
        ) : isError ? (
          <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
            <p className="text-sm font-semibold text-rose-800">
              {error instanceof Error ? error.message : 'Failed to load businesses.'}
            </p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5F5F59]">No businesses match your filters.</p>
        ) : (
          <>
            {/* Mobile Stacked Business Cards */}
            <div className="space-y-3 md:hidden">
              {rows.map((r) => (
                <div
                  key={r._id}
                  className="space-y-3 rounded-2xl border border-[#E3E3DD] bg-[#F4F3EE]/50 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-[#111111]">{r.name}</p>
                      <p className="truncate text-xs text-[#5F5F59]">{r.ownerName}</p>
                      <p className="truncate text-[11px] text-[#5F5F59]">{r.ownerEmail}</p>
                    </div>
                    <Badge variant={r.status === 'suspended' ? 'danger' : 'success'}>
                      {r.status}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-white p-2.5 text-center text-xs">
                    <div>
                      <p className="font-display text-lg font-extrabold leading-none">
                        {r.loyaltyCardCount}
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold uppercase text-[#5F5F59]">
                        Cards
                      </p>
                    </div>
                    <div>
                      <p className="font-display text-lg font-extrabold leading-none">
                        {r.totalStampsAwarded}
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold uppercase text-[#5F5F59]">
                        Stamps
                      </p>
                    </div>
                    <div className="flex flex-col items-center justify-center">
                      <Badge variant={r.isPremium ? 'success' : 'default'}>
                        {r.plan.replace('_', ' ')}
                      </Badge>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#5F5F59]">
                    Registered {new Date(r.registrationDate).toLocaleDateString()} · Sub:{' '}
                    <span className="font-semibold capitalize">{r.subscriptionStatus}</span>
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <Link to={`/admin/businesses/${r._id}`}>
                      <Button variant="outline" size="sm" className="w-full">
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                    </Link>
                    <Button
                      variant={r.status === 'suspended' ? 'primary' : 'danger'}
                      size="sm"
                      className="w-full"
                      disabled={busy}
                      onClick={() => {
                        if (busy) return;
                        activeOpRef.current += 1;
                        setTarget(r);
                        setReason('');
                      }}
                    >
                      {r.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto rounded-2xl border border-[#E3E3DD] md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E3E3DD] bg-[#F4F3EE] uppercase text-[#5F5F59]">
                  <tr>
                    <th className="px-4 py-3">Business & Owner</th>
                    <th className="px-4 py-3">Registered</th>
                    <th className="px-4 py-3">Plan / Sub</th>
                    <th className="px-4 py-3">Cards</th>
                    <th className="px-4 py-3">Stamps</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E3DD] bg-white">
                  {rows.map((r) => (
                    <tr key={r._id} className="hover:bg-[#F4F3EE]/50">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#111111]">{r.name}</p>
                        <p className="text-[11px] text-[#5F5F59]">
                          {r.ownerName} · {r.ownerEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#5F5F59]">
                        {new Date(r.registrationDate).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={r.isPremium ? 'success' : 'default'}>
                          {r.plan.replace('_', ' ')} ({r.subscriptionStatus})
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">{r.loyaltyCardCount}</td>
                      <td className="px-4 py-3 font-mono font-bold">{r.totalStampsAwarded}</td>
                      <td className="px-4 py-3">
                        <Badge variant={r.status === 'suspended' ? 'danger' : 'success'}>
                          {r.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Link to={`/admin/businesses/${r._id}`}>
                            <Button variant="outline" size="sm">
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </Button>
                          </Link>
                          <Button
                            variant={r.status === 'suspended' ? 'primary' : 'danger'}
                            size="sm"
                            disabled={busy}
                            onClick={() => {
                              if (busy) return;
                              activeOpRef.current += 1;
                              setTarget(r);
                              setReason('');
                            }}
                          >
                            {r.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      <Modal
        open={Boolean(target)}
        onClose={() => {
          if (busy) return;
          activeOpRef.current += 1;
          setTarget(null);
        }}
        title={
          target
            ? `${target.status === 'suspended' ? 'Reactivate' : 'Suspend'} "${target.name}"`
            : 'Update Status'
        }
      >
        <form onSubmit={submitStatusChange} className="space-y-4">
          <p className="text-xs text-[#5F5F59]">
            A mandatory reason is required and recorded in the platform activity log.
          </p>
          <Input
            label="Reason *"
            required
            minLength={3}
            placeholder="e.g. Policy violation or payment verified"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                if (busy) return;
                activeOpRef.current += 1;
                setTarget(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={target?.status === 'suspended' ? 'primary' : 'danger'}
              isLoading={busy}
            >
              Confirm
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
