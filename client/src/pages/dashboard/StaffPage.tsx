import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { DataTable, type DataColumn } from '@/components/ui/DataTable';
import { apiRequest } from '@/lib/api';

interface StaffMember {
  _id: string;
  name: string;
  email: string;
  role: 'owner' | 'manager' | 'staff' | 'viewer';
  status: 'invited' | 'active' | 'revoked';
  stampsIssuedCount: number;
}

export function StaffPage({ embedded = false }: { embedded?: boolean }) {
  const queryClient = useQueryClient();
  const { data: staff = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['staff'],
    queryFn: () => apiRequest<StaffMember[]>('/staff'),
  });
  const { data: activity } = useQuery({
    queryKey: ['staff-activity'],
    queryFn: () =>
      apiRequest<{
        logs: Array<{ _id: string; action: string; resourceType: string; createdAt: string }>;
      }>('/staff/activity'),
  });

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'manager' | 'staff' | 'viewer'>('staff');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/staff', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, role }),
      });
      setName('');
      setEmail('');
      setPassword('');
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['staff'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add staff member');
    } finally {
      setSaving(false);
    }
  }

  async function revokeStaff(id: string) {
    setError(null);
    try {
      await apiRequest(`/staff/${id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['staff'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke staff access');
    }
  }

  const columns: DataColumn<StaffMember>[] = [
    {
      key: 'name',
      header: 'Team Member',
      render: (r) => (
        <div>
          <p className="font-semibold">{r.name}</p>
          <p className="text-xs text-[#5F5F59]">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (r) => <Badge variant="primary">{r.role}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge variant={r.status === 'active' ? 'success' : 'danger'}>{r.status}</Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (r) =>
        r.role !== 'owner' && r.status !== 'revoked' ? (
          <Button size="sm" variant="danger" onClick={() => void revokeStaff(r._id)}>
            <ShieldAlert className="h-3.5 w-3.5" />
            Revoke
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {!embedded ? (
          <div>
            <h1 className="font-display text-2xl font-bold">Staff & Permissions</h1>
            <p className="text-sm text-[#5F5F59]">
              Create individual staff logins, assign roles, and audit counter activity.
            </p>
          </div>
        ) : (
          <p className="text-sm text-[#5F5F59]">
            Add staff members so they can scan customer cards at the counter.
          </p>
        )}
        <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Staff Account
        </Button>
      </div>

      {(error || isError) && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          <span>{error ?? 'Failed to load staff members.'}</span>
          {isError && (
            <button type="button" onClick={() => void refetch()} className="font-bold underline">
              Retry
            </button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-white/70" />
      ) : (
        <>
          {/* Mobile Stacked Staff Cards */}
          <div className="space-y-2.5 md:hidden">
            {staff.length === 0 ? (
              <Card className="p-6 text-center text-sm text-[#5F5F59]">No staff members yet.</Card>
            ) : (
              staff.map((r) => (
                <Card key={r._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#111111]">{r.name}</p>
                      <p className="truncate text-xs text-[#5F5F59]">{r.email}</p>
                    </div>
                    <Badge variant={r.status === 'active' ? 'success' : 'danger'}>
                      {r.status}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="primary">{r.role}</Badge>
                    {r.role !== 'owner' && r.status !== 'revoked' && (
                      <Button size="sm" variant="danger" onClick={() => void revokeStaff(r._id)}>
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>

          <div className="hidden md:block">
            <DataTable columns={columns} data={staff} keyExtractor={(r) => r._id} />
          </div>
        </>
      )}

      <Card className="p-4 sm:p-6">
        <h2 className="font-semibold">Recent Staff & Security Audit Logs</h2>
        <div className="mt-4 space-y-2">
          {(activity?.logs ?? []).slice(0, 8).map((log) => (
            <div
              key={log._id}
              className="flex flex-col gap-1 rounded-xl bg-[#F1F1ED] px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="break-all font-mono text-[#111111]">{log.action}</span>
              <span className="shrink-0 text-[11px] text-[#5F5F59]">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Staff Account">
        <form onSubmit={handleInvite} className="space-y-4">
          <Input
            label="Staff Name *"
            required
            minLength={2}
            maxLength={80}
            placeholder="Jordan Lee"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Email *"
            type="email"
            required
            maxLength={120}
            placeholder="staff@yourshop.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Temporary Password *"
            type="password"
            minLength={8}
            maxLength={128}
            required
            hint="Minimum 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Select
            label="Role"
            value={role}
            onChange={(e) => setRole(e.target.value as 'manager' | 'staff' | 'viewer')}
            options={[
              { value: 'staff', label: 'Staff Member (Scanner & Counter)' },
              { value: 'manager', label: 'Manager (Operations & Events)' },
              { value: 'viewer', label: 'Viewer (Read-Only Reports)' },
            ]}
          />
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <Button type="submit" variant="primary" isLoading={saving} className="w-full">
            Create Staff Login
          </Button>
        </form>
      </Modal>
    </div>
  );
}
