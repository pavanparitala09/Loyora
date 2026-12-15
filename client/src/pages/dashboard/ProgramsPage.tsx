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

export function ProgramsPage() {
  const queryClient = useQueryClient();
  const { data: programs = [] } = useQuery({
    queryKey: ['loyalty-programs'],
    queryFn: () => apiRequest<ProgramItem[]>('/loyalty-programs'),
  });

  async function setDefault(id: string) {
    await apiRequest(`/loyalty-programs/${id}/set-default`, { method: 'POST' });
    await queryClient.invalidateQueries({ queryKey: ['loyalty-programs'] });
  }

  async function toggleActive(p: ProgramItem) {
    await apiRequest(`/loyalty-programs/${p._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    await queryClient.invalidateQueries({ queryKey: ['loyalty-programs'] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Loyalty Programs</h1>
          <p className="text-sm text-[#5F5F59]">
            Manage active card programs across all 8 supported loyalty engines.
          </p>
        </div>
        <Link to="/dashboard/designer">
          <Button variant="primary" size="sm">
            Open Card Designer
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {programs.map((p) => (
          <Card key={p._id} className="flex flex-col justify-between p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold">{p.name}</h2>
                  {p.isDefault && <Badge variant="primary">Default</Badge>}
                </div>
                <p className="mt-1 text-xs text-[#5F5F59]">
                  {CARD_TYPE_META[p.cardType].title} · {p.appearance.shopName}
                </p>
              </div>
              <Badge variant={p.isActive ? 'success' : 'default'}>
                {p.isActive ? 'Active' : 'Paused'}
              </Badge>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {!p.isDefault && (
                <Button size="sm" variant="outline" onClick={() => void setDefault(p._id)}>
                  Set Default
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => void toggleActive(p)}>
                {p.isActive ? 'Pause Program' : 'Activate'}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
