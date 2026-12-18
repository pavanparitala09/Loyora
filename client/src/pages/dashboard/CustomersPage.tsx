import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Stamp } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { DataTable, type DataColumn } from '@/components/ui/DataTable';
import { apiRequest } from '@/lib/api';

interface CustomerItem {
  _id: string;
  firstName: string;
  email?: string;
  whatsapp?: string;
  referralCode?: string;
  segment: 'new' | 'regular' | 'at_risk' | 'lapsed';
  totalVisits: number;
  lastVisitAt?: string;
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
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState('all');
  const [addOpen, setAddOpen] = useState(false);
  const [newFirstName, setNewFirstName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [actionNotice, setActionNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [creating, setCreating] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['customers', search, segment],
    queryFn: () =>
      apiRequest<{ items: CustomerItem[]; pagination: { total: number } }>(
        `/customers?search=${encodeURIComponent(search)}&segment=${segment}`,
      ),
  });

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setActionNotice(null);
    try {
      await apiRequest('/customers', {
        method: 'POST',
        body: JSON.stringify({ firstName: newFirstName, email: newEmail || undefined }),
      });
      setNewFirstName('');
      setNewEmail('');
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

  const columns: DataColumn<CustomerItem>[] = [
    {
      key: 'name',
      header: 'Customer Details',
      render: (row) => (
        <div>
          <Link
            to={`/dashboard/customers/${row._id}`}
            className="font-semibold text-[#111111] hover:underline"
          >
            {row.firstName}
          </Link>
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
      render: (row) => {
        const c = row.cards[0];
        if (!c) return <span className="text-xs text-[#5F5F59]">None</span>;
        return (
          <span className="text-xs font-semibold text-[#111111]">
            {c.cardType === 'stamp' && `${c.currentStamps} stamps`}
            {c.cardType === 'points' && `${c.pointsBalance} pts`}
            {c.cardType === 'prepaid' && `$${(c.prepaidBalanceCents / 100).toFixed(2)}`}
            {c.cardType === 'spin_to_win' && `${c.spinCredits} spins`}
            {c.cardType === 'membership' && `${c.membershipVisitsRemaining} left`}
            {c.cardType === 'visit_pack' && `${c.visitPackRemaining} left`}
            {(c.cardType === 'levels' || c.cardType === 'coupon') && c.status}
          </span>
        );
      },
    },
    {
      key: 'visits',
      header: 'Visits',
      render: (row) => <span className="font-mono text-xs">{row.totalVisits}</span>,
    },
    {
      key: 'actions',
      header: 'Stamp / Profile',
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
              Details
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Customers</h1>
          <p className="text-sm text-[#5F5F59]">
            {data?.pagination.total ?? 0} total members — view details or add stamps directly from
            any customer row.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Customer
        </Button>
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-[220px] flex-1">
            <Input
              placeholder="Search by name, email, or WhatsApp…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'regular', label: 'Regulars' },
              { id: 'new', label: 'New' },
              { id: 'at_risk', label: 'At Risk' },
              { id: 'lapsed', label: 'Lapsed' },
            ].map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => setSegment(seg.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  segment === seg.id
                    ? 'bg-[#B8F000] text-[#111111]'
                    : 'bg-[#F4F3EE] text-[#5F5F59] hover:text-[#111111]'
                }`}
              >
                {seg.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-white/70" />
      ) : (
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          keyExtractor={(r) => r._id}
          emptyMessage="No customers found matching your filters."
          onRowClick={(r) => navigate(`/dashboard/customers/${r._id}`)}
        />
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Customer">
        <form onSubmit={handleAddCustomer} className="space-y-4">
          <Input
            label="First Name *"
            required
            value={newFirstName}
            onChange={(e) => setNewFirstName(e.target.value)}
          />
          <Input
            label="Email (Optional)"
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
          />
          <Button type="submit" variant="primary" isLoading={creating} className="w-full">
            Create Customer & Pass
          </Button>
        </form>
      </Modal>
    </div>
  );
}
