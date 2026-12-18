import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { apiRequest } from '@/lib/api';

interface NotificationDoc {
  _id: string;
  category: string;
  title: string;
  body: string;
  linkUrl?: string;
  readAt?: string | null;
  createdAt: string;
}

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['owner-notifications'],
    queryFn: () =>
      apiRequest<{ items: NotificationDoc[]; unreadCount: number }>('/notifications'),
  });

  async function markRead(id: string) {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    await queryClient.invalidateQueries({ queryKey: ['owner-notifications'] });
  }

  async function markAllRead() {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    await queryClient.invalidateQueries({ queryKey: ['owner-notifications'] });
  }

  const items = data?.items ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Notifications Center</h1>
          <p className="mt-1 text-xs text-[#5F5F59] sm:text-sm">
            Real-time alerts for new members, event check-ins, reward redemptions, and billing.
          </p>
        </div>
        {(data?.unreadCount ?? 0) > 0 && (
          <Button variant="outline" size="sm" onClick={() => void markAllRead()}>
            <CheckCheck className="h-4 w-4" />
            Mark All Read ({data?.unreadCount})
          </Button>
        )}
      </div>

      <Card className="p-5 sm:p-6">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-[#5F5F59]">Loading notifications…</p>
        ) : items.length === 0 ? (
          <div className="py-10 text-center">
            <Bell className="mx-auto h-9 w-9 text-[#5F5F59]" />
            <p className="mt-2 text-sm text-[#5F5F59]">You are all caught up.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((n) => (
              <div
                key={n._id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
                  n.readAt
                    ? 'border-[#E3E3DD] bg-white'
                    : 'border-[#111111]/25 bg-[#B8F000]/15'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={n.readAt ? 'default' : 'primary'}>
                      {n.category.replace(/_/g, ' ')}
                    </Badge>
                    <span className="text-[11px] text-[#5F5F59]">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 font-bold text-[#111111]">{n.title}</p>
                  <p className="text-xs text-[#5F5F59]">{n.body}</p>
                </div>
                <div className="flex items-center gap-2">
                  {n.linkUrl && (
                    <Link to={n.linkUrl}>
                      <Button variant="outline" size="sm">
                        Open
                      </Button>
                    </Link>
                  )}
                  {!n.readAt && (
                    <Button variant="ghost" size="sm" onClick={() => void markRead(n._id)}>
                      Mark Read
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
