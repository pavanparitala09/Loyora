import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { Card } from '@/components/ui/Card';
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
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const autoReadInFlight = useRef(false);
  const pendingReconcile = useRef(false);
  const lastHandledSignature = useRef<string>('');

  const { data, isLoading, dataUpdatedAt } = useQuery({
    queryKey: ['owner-notifications'],
    queryFn: () =>
      apiRequest<{ items: NotificationDoc[]; unreadCount: number }>('/notifications'),
  });

  useEffect(() => {
    if (!data) return;
    const unreadIds = data.items
      .filter((n) => !n.readAt)
      .map((n) => n._id)
      .sort();
    const hasUnread = unreadIds.length > 0 || data.unreadCount > 0;
    const signature = `${data.unreadCount}:${unreadIds.join(',')}`;

    if (!hasUnread) {
      lastHandledSignature.current = signature;
      pendingReconcile.current = false;
      return;
    }

    if (signature === lastHandledSignature.current && !pendingReconcile.current) {
      return;
    }

    if (autoReadInFlight.current) {
      pendingReconcile.current = true;
      return;
    }

    const runReconcile = () => {
      autoReadInFlight.current = true;
      pendingReconcile.current = false;
      lastHandledSignature.current = signature;

      void apiRequest('/notifications/read-all', { method: 'POST' })
        .then(() => queryClient.invalidateQueries({ queryKey: ['owner-notifications'] }))
        .catch(() => {
          // Allow retry on next fetch if read-all failed
          lastHandledSignature.current = '';
        })
        .finally(() => {
          autoReadInFlight.current = false;
          if (pendingReconcile.current) {
            const latest = queryClient.getQueryData<{
              items: NotificationDoc[];
              unreadCount: number;
            }>(['owner-notifications']);
            const latestUnreadIds = (latest?.items ?? [])
              .filter((n) => !n.readAt)
              .map((n) => n._id)
              .sort();
            if (latestUnreadIds.length > 0 || (latest?.unreadCount ?? 0) > 0) {
              runReconcile();
            } else {
              pendingReconcile.current = false;
            }
          }
        });
    };

    runReconcile();
  }, [data, dataUpdatedAt, queryClient]);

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
                onClick={n.linkUrl ? () => navigate(n.linkUrl!) : undefined}
                role={n.linkUrl ? 'button' : undefined}
                tabIndex={n.linkUrl ? 0 : undefined}
                onKeyDown={
                  n.linkUrl
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') navigate(n.linkUrl!);
                      }
                    : undefined
                }
                className={`rounded-2xl border p-4 transition-colors ${
                  n.readAt
                    ? 'border-[#E3E3DD] bg-white'
                    : 'border-[#111111]/25 bg-[#B8F000]/15'
                } ${n.linkUrl ? 'cursor-pointer hover:border-[#111111]/40' : ''}`}
              >
                <div className="min-w-0">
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
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
