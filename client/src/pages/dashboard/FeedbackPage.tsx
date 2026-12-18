import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MessageSquareHeart, Send, Star } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { apiRequest } from '@/lib/api';

interface FeedbackItem {
  _id: string;
  rating: number;
  category?: string;
  comment?: string;
  ownerResponse?: string;
  respondedAt?: string;
  routedToGoogleReview: boolean;
  resolved: boolean;
  createdAt: string;
  customerId?: { firstName?: string; email?: string };
}

export function FeedbackPage() {
  const queryClient = useQueryClient();
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['feedback-list'],
    queryFn: () => apiRequest<FeedbackItem[]>('/feedback'),
  });

  async function sendReply(id: string) {
    const text = (replyDrafts[id] || '').trim();
    if (!text) return;
    await apiRequest(`/feedback/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ ownerResponse: text }),
    });
    setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
    setNotice('Response saved and marked resolved.');
    await queryClient.invalidateQueries({ queryKey: ['feedback-list'] });
  }

  async function markResolved(id: string) {
    await apiRequest(`/feedback/${id}/resolve`, { method: 'PATCH' });
    await queryClient.invalidateQueries({ queryKey: ['feedback-list'] });
  }

  const avgRating =
    items.length > 0
      ? (items.reduce((sum, f) => sum + f.rating, 0) / items.length).toFixed(1)
      : '—';
  const unresolvedCount = items.filter((f) => !f.resolved).length;

  return (
    <div className="space-y-5">
      <div className="rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6">
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Customer Feedback</h1>
        <p className="mt-1 text-xs text-[#5F5F59] sm:text-sm">
          Monitor ratings, respond directly to private feedback, and route 4–5 star regulars to Google Reviews.
        </p>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <Card className="bg-[#B8F000] p-4">
          <p className="text-[11px] font-bold uppercase text-[#111111]/70">Average Rating</p>
          <p className="mt-1 font-display text-3xl font-extrabold">{avgRating} ★</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase text-[#5F5F59]">Total Reviews</p>
          <p className="mt-1 font-display text-3xl font-extrabold">{items.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase text-[#5F5F59]">Needs Follow-Up</p>
          <p className="mt-1 font-display text-3xl font-extrabold">{unresolvedCount}</p>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-[#5F5F59]">Loading feedback…</p>
        ) : items.length === 0 ? (
          <div className="py-8 text-center">
            <MessageSquareHeart className="mx-auto h-9 w-9 text-[#5F5F59]" />
            <p className="mt-2 text-sm text-[#5F5F59]">No customer feedback submitted yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item._id}
                className="rounded-2xl border border-[#E3E3DD] bg-[#F4F3EE]/60 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#111111]">
                      {item.customerId?.firstName || 'Guest'}
                    </span>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                      {item.rating}/5
                    </span>
                    {item.routedToGoogleReview && (
                      <Badge variant="success">Routed to Google Review</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#5F5F59]">
                    <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                    <Badge variant={item.resolved ? 'success' : 'warning'}>
                      {item.resolved ? 'Resolved' : 'Open'}
                    </Badge>
                  </div>
                </div>

                {item.comment && <p className="mt-2 text-sm text-[#111111]">{item.comment}</p>}

                {item.ownerResponse ? (
                  <div className="mt-3 rounded-xl border border-[#E3E3DD] bg-white p-3 text-xs">
                    <p className="font-bold text-[#111111]">Owner Reply:</p>
                    <p className="mt-0.5 text-[#5F5F59]">{item.ownerResponse}</p>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <input
                      type="text"
                      placeholder="Write a response…"
                      value={replyDrafts[item._id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [item._id]: e.target.value }))
                      }
                      className="h-9 min-w-[200px] flex-1 rounded-xl border border-[#E3E3DD] bg-white px-3 text-xs"
                    />
                    <Button size="sm" variant="primary" onClick={() => void sendReply(item._id)}>
                      <Send className="h-3.5 w-3.5" />
                      Reply
                    </Button>
                    {!item.resolved && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void markResolved(item._id)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolve
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
