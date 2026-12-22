import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus, Stamp } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { DataTable, type DataColumn } from '@/components/ui/DataTable';
import { apiRequest, buildApiUrl, getAccessToken, getActiveBusinessId } from '@/lib/api';

interface CustomerItem {
  _id: string;
  firstName: string;
  email?: string;
  whatsapp?: string;
  referralCode?: string;
  segment: 'new' | 'regular' | 'at_risk' | 'lapsed';
  status: 'active' | 'suspended' | 'deletion_requested' | 'deleted';
  totalVisits: number;
  lastVisitAt?: string;
  createdAt: string;
  cards: Array<{
    _id: string;
    cardType: string;
    publicToken: string;
    status: string;
    currentStamps: number;
    pointsBalance: number;
    prepaidBalanceCents: number;
    spinCredits: number;
    membershipVisitsRemaining: number;
    visitPackRemaining: number;
  }>;
}

export function CustomersPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [segment, setSegment] = useState('all');
  const [addOpen, setAddOpen] = useState(false);
  const [newFirstName, setNewFirstName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [actionNotice, setActionNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const q = params.get('search');
    if (q !== null) setSearch(q);
  }, [params]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['customers', search, segment],
    queryFn: () =>
      apiRequest<{ items: CustomerItem[]; pagination: { total: number } }>(
        `/customers?search=${encodeURIComponent(search)}&segment=${segment}`,
      ),
  });

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (newFirstName.trim().length < 2) {
      setActionNotice({ ok: false, text: 'Please enter a full name (at least 2 characters).' });
      return;
    }
    if (!/^\d{10}$/.test(newPhone.trim())) {
      setActionNotice({ ok: false, text: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    if (newEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
      setActionNotice({ ok: false, text: 'Please enter a valid email address.' });
      return;
    }
    setCreating(true);
    setActionNotice(null);
    try {
      await apiRequest('/customers', {
        method: 'POST',
        body: JSON.stringify({
          firstName: newFirstName.trim(),
          whatsapp: newPhone.trim(),
          email: newEmail.trim() || undefined,
        }),
      });
      setNewFirstName('');
      setNewEmail('');
      setNewPhone('');
      setAddOpen(false);
      setActionNotice({ ok: true, text: `Added ${newFirstName} and created their loyalty card.` });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
    } catch (err) {
      setActionNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to add customer',
      });
    } finally {
      setCreating(false);
    }
  }

  async function issueVisit(cardId: string, customerName?: string) {
    setActionNotice(null);
    try {
      await apiRequest('/visits', {
        method: 'POST',
        body: JSON.stringify({ cardId, bypassCooldown: true }),
      });
      setActionNotice({
        ok: true,
        text: customerName
          ? `+1 stamp / visit added for ${customerName}.`
          : '+1 stamp / visit recorded.',
      });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
    } catch (err) {
      setActionNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to record visit',
      });
    }
  }

  async function exportCustomersCsv() {
    const res = await fetch(buildApiUrl('/analytics/export?type=customers'), {
      headers: {
        Authorization: `Bearer ${getAccessToken() ?? ''}`,
        'x-business-id': getActiveBusinessId() ?? '',
      },
      credentials: 'include',
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'customers-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function formatBalance(c?: CustomerItem['cards'][number]): string {
    if (!c) return 'None';
    if (c.cardType === 'stamp') return `${c.currentStamps} stamps`;
    if (c.cardType === 'points') return `${c.pointsBalance} pts`;
    if (c.cardType === 'prepaid') return `₹${(c.prepaidBalanceCents / 100).toFixed(2)}`;
    if (c.cardType === 'spin_to_win') return `${c.spinCredits} spins`;
    if (c.cardType === 'membership') return `${c.membershipVisitsRemaining} left`;
    if (c.cardType === 'visit_pack') return `${c.visitPackRemaining} left`;
    return c.status;
  }

  const columns: DataColumn<CustomerItem>[] = [
    {
      key: 'name',
      header: 'Customer Details',
      render: (row) => (
        <div>
          <div className="flex items-center gap-2">
            <Link
              to={`/dashboard/customers/${row._id}`}
              className="font-semibold text-[#111111] hover:underline"
            >
              {row.firstName}
            </Link>
            {row.status === 'suspended' && <Badge variant="danger">Suspended</Badge>}
          </div>
          <p className="text-xs text-[#5F5F59]">
            {row.email || row.whatsapp || 'Guest Pass'}
            {row.referralCode ? ` · Ref: ${row.referralCode}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'segment',
      header: 'Segment',
      render: (row) => (
        <Badge
          variant={
            row.segment === 'regular'
              ? 'success'
              : row.segment === 'at_risk'
                ? 'warning'
                : row.segment === 'lapsed'
                  ? 'danger'
                  : 'primary'
          }
        >
          {row.segment}
        </Badge>
      ),
    },
    {
      key: 'card',
      header: 'Card Balance',
      render: (row) => (
        <span className="text-xs font-semibold text-[#111111]">{formatBalance(row.cards[0])}</span>
      ),
    },
    {
      key: 'visits',
      header: 'Visits',
      render: (row) => <span className="font-mono text-xs">{row.totalVisits}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => {
        const card = row.cards[0];
        return (
          <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
            {card && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => void issueVisit(card._id, row.firstName)}
              >
                <Stamp className="h-3.5 w-3.5" />
                +1 Stamp
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate(`/dashboard/customers/${row._id}`)}
            >
              Profile
            </Button>
          </div>
        );
      },
    },
  ];

  const items = data?.items ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Customers</h1>
          <p className="text-xs text-[#5F5F59] sm:text-sm">
            {data?.pagination.total ?? 0} total members — search, filter segments, adjust stamps, or inspect history.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void exportCustomersCsv()}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Customer
          </Button>
        </div>
      </div>

      {actionNotice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            actionNotice.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-rose-300 bg-rose-50 text-rose-800'
          }`}
        >
          {actionNotice.text}
        </div>
      )}

      {isError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          <span>Unable to load customers.</span>
          <button type="button" onClick={() => void refetch()} className="font-bold underline">
            Retry
          </button>
        </div>
      )}

      <Card className="space-y-4 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex-1">
            <Input
              placeholder="Search by name, email, or phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {[
              { id: 'all', label: 'All' },
              { id: 'regular', label: 'Regulars' },
              { id: 'new', label: 'New' },
              { id: 'at_risk', label: 'At Risk' },
              { id: 'lapsed', label: 'Inactive / Lapsed' },
            ].map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => setSegment(seg.id)}
                className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  segment === seg.id
                    ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                    : 'border-[#E3E3DD] bg-[#F1F1ED] text-[#5F5F59] hover:text-[#111111]'
                }`}
              >
                {seg.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Stacked Cards (No Horizontal Scrolling!) */}
        <div className="space-y-2.5 md:hidden">
          {isLoading ? (
            <p className="py-8 text-center text-sm text-[#5F5F59]">Loading customers…</p>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#5F5F59]">
              No customers match your filter yet.
            </p>
          ) : (
            items.map((c) => {
              const card = c.cards[0];
              return (
                <div
                  key={c._id}
                  onClick={() => navigate(`/dashboard/customers/${c._id}`)}
                  className="rounded-2xl border border-[#E3E3DD] bg-[#F4F3EE]/60 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-base font-bold text-[#111111]">{c.firstName}</p>
                      <p className="truncate text-xs text-[#5F5F59]">
                        {c.email || c.whatsapp || 'Guest Pass'}
                      </p>
                    </div>
                    <Badge
                      variant={
                        c.segment === 'regular'
                          ? 'success'
                          : c.segment === 'at_risk'
                            ? 'warning'
                            : c.segment === 'lapsed'
                              ? 'danger'
                              : 'primary'
                      }
                    >
                      {c.segment}
                    </Badge>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-[#5F5F59]">
                    <span className="font-semibold text-[#111111]">{formatBalance(card)}</span>
                    <span>{c.totalVisits} visits</span>
                  </div>

                  <div
                    className="mt-3 grid grid-cols-2 gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {card ? (
                      <Button
                        size="sm"
                        variant="primary"
                        className="w-full"
                        onClick={() => void issueVisit(card._id, c.firstName)}
                      >
                        <Stamp className="h-3.5 w-3.5" />
                        +1 Stamp
                      </Button>
                    ) : (
                      <div />
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={() => navigate(`/dashboard/customers/${c._id}`)}
                    >
                      View Profile
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop DataTable */}
        <div className="hidden md:block">
          {isLoading ? (
            <p className="py-8 text-center text-sm text-[#5F5F59]">Loading customers…</p>
          ) : (
            <DataTable
              columns={columns}
              data={items}
              keyExtractor={(row) => row._id}
              emptyMessage="No customers match your filter yet."
              onRowClick={(row) => navigate(`/dashboard/customers/${row._id}`)}
            />
          )}
        </div>
      </Card>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Walk-In Customer">
        <form onSubmit={handleAddCustomer} className="space-y-4">
          <Input
            label="Full Name *"
            required
            minLength={2}
            maxLength={100}
            placeholder="Alex Sharma"
            value={newFirstName}
            onChange={(e) => setNewFirstName(e.target.value)}
          />
          <Input
            label="WhatsApp / Mobile Number *"
            type="tel"
            inputMode="numeric"
            required
            minLength={10}
            pattern="[0-9]{10}"
            title="Enter a valid 10-digit mobile number"
            placeholder="9876543210"
            hint="10-digit mobile number"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value.replace(/\D/g, ''))}
          />
          <Input
            label="Email (optional)"
            type="email"
            maxLength={120}
            placeholder="alex@example.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={creating}>
              Create Loyalty Card
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
