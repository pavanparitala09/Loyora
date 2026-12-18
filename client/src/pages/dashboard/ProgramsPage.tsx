import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CARD_TYPE_META, type CardType } from '@fourthvisit/shared';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { apiRequest } from '@/lib/api';

interface ProgramItem {
  _id: string;
  name: string;
  cardType: CardType;
  isActive: boolean;
  isDefault: boolean;
  appearance: {
    shopName: string;
    primaryColor: string;
    secondaryColor: string;
  };
}

export function ProgramsPage({
  embedded = false,
  onEditProgram,
}: {
  embedded?: boolean;
  onEditProgram?: (programId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: programs = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['loyalty-programs'],
    queryFn: () => apiRequest<ProgramItem[]>('/loyalty-programs'),
  });

  async function setDefault(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await apiRequest(`/loyalty-programs/${id}/set-default`, { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['loyalty-programs'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to set default card');
    } finally {
      setBusyId(null);
    }
  }

  async function toggleActive(p: ProgramItem) {
    setBusyId(p._id);
    setError(null);
    try {
      await apiRequest(`/loyalty-programs/${p._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !p.isActive }),
      });
      await queryClient.invalidateQueries({ queryKey: ['loyalty-programs'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update card status');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">Loyalty Programs</h1>
            <p className="text-sm text-[#5F5F59]">
              Manage active card programs across all 8 supported loyalty engines.
            </p>
          </div>
          <Link to="/dashboard/card?tab=design">
            <Button variant="primary" size="sm">
              Open Card Designer
            </Button>
          </Link>
        </div>
      )}

      {(error || isError) && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          <span>{error ?? 'Failed to load loyalty programs.'}</span>
          {isError && (
            <button type="button" onClick={() => void refetch()} className="font-bold underline">
              Retry
            </button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-36 animate-pulse rounded-2xl bg-white/70" />
          <div className="h-36 animate-pulse rounded-2xl bg-white/70" />
        </div>
      ) : programs.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm font-semibold">No loyalty programs yet.</p>
          <p className="mt-1 text-xs text-[#5F5F59]">
            Design your first loyalty card to start onboarding customers.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {programs.map((p) => (
            <Card key={p._id} className="flex flex-col justify-between p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span
                    className="h-9 w-9 shrink-0 rounded-xl border border-black/10"
                    style={{ backgroundColor: p.appearance.primaryColor }}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold">{p.name}</h2>
                      {p.isDefault && <Badge variant="primary">Default</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-[#5F5F59]">
                      {CARD_TYPE_META[p.cardType].title} · {p.appearance.shopName}
                    </p>
                  </div>
                </div>
                <Badge variant={p.isActive ? 'success' : 'default'}>
                  {p.isActive ? 'Active' : 'Paused'}
                </Badge>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {onEditProgram ? (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => onEditProgram(p._id)}
                  >
                    Edit Design
                  </Button>
                ) : (
                  <Link to={`/dashboard/card?tab=design&programId=${p._id}`}>
                    <Button size="sm" variant="primary">
                      Edit Design
                    </Button>
                  </Link>
                )}
                {!p.isDefault && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === p._id}
                    onClick={() => void setDefault(p._id)}
                  >
                    Set Default
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busyId === p._id}
                  onClick={() => void toggleActive(p)}
                >
                  {p.isActive ? 'Pause' : 'Activate'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
