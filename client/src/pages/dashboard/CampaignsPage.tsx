import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Send, RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { apiRequest } from '@/lib/api';

interface CampaignsPayload {
  campaigns: Array<{
    _id: string;
    name: string;
    type: string;
    audience: string;
    channel: string;
    status: string;
    stats: {
      targeted: number;
      delivered: number;
      delayedQuietHours: number;
      skippedFrequencyCap: number;
      skippedUnsupportedChannel: number;
    };
  }>;
  channels: Record<string, { supported: boolean; label: string }>;
}

export function CampaignsPage() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => apiRequest<CampaignsPayload>('/campaigns'),
  });

  const [name, setName] = useState('Weekend Double Stamp Alert');
  const [type, setType] = useState<'broadcast' | 'win_back' | 'birthday' | 'review_request'>('broadcast');
  const [audience, setAudience] = useState<'all' | 'regulars' | 'close_to_reward' | 'inactive'>('all');
  const [channel, setChannel] = useState<'wallet_lockscreen' | 'email' | 'whatsapp'>('wallet_lockscreen');
  const [messageTitle, setMessageTitle] = useState('Bonus Stamp Today');
  const [messageBody, setMessageBody] = useState('Drop by before 6pm for a bonus stamp on your card.');
  const [winBackStatus, setWinBackStatus] = useState<string | null>(null);

  async function createAndSend(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/campaigns', {
      method: 'POST',
      body: JSON.stringify({
        name,
        type,
        audience,
        channel,
        messageTitle,
        messageBody,
        sendNow: true,
      }),
    });
    await queryClient.invalidateQueries({ queryKey: ['campaigns'] });
  }

  async function scanOverdue() {
    const res = await apiRequest<{ overdueCount: number }>('/campaigns/win-back/scan', {
      method: 'POST',
    });
    setWinBackStatus(`Identified ${res.overdueCount} overdue customer(s) for win-back.`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Campaigns & Retention</h1>
          <p className="text-sm text-[#5F5F59]">
            Send segmented lock-screen or email campaigns with automatic quiet hours & weekly caps.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void scanOverdue()}>
          <RefreshCw className="h-4 w-4" />
          Scan Overdue Win-Back Customers
        </Button>
      </div>

      {winBackStatus && (
        <div className="rounded-xl border border-[#111111]/40 bg-[#111111]/10 p-3 text-xs text-[#111111]">
          {winBackStatus}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Megaphone className="h-4 w-4 text-[#111111]" />
            Launch Campaign
          </h2>
          <form onSubmit={createAndSend} className="mt-4 space-y-4">
            <Input label="Campaign Name" required value={name} onChange={(e) => setName(e.target.value)} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Type"
                value={type}
                onChange={(e) => setType(e.target.value as typeof type)}
                options={[
                  { value: 'broadcast', label: 'Broadcast' },
                  { value: 'win_back', label: 'Win-Back' },
                  { value: 'birthday', label: 'Birthday' },
                  { value: 'review_request', label: 'Review Request' },
                ]}
              />
              <Select
                label="Audience Segment"
                value={audience}
                onChange={(e) => setAudience(e.target.value as typeof audience)}
                options={[
                  { value: 'all', label: 'All Customers' },
                  { value: 'regulars', label: 'Regulars' },
                  { value: 'close_to_reward', label: 'Close to Reward' },
                  { value: 'inactive', label: 'Inactive / Overdue' },
                ]}
              />
            </div>

            <Select
              label="Delivery Channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as typeof channel)}
              options={[
                { value: 'wallet_lockscreen', label: 'Wallet Lock Screen Notification (Active)' },
                { value: 'email', label: 'Email (Active)' },
                { value: 'whatsapp', label: 'WhatsApp (External BSP Required)' },
              ]}
            />

            <Input
              label="Notification Title"
              required
              value={messageTitle}
              onChange={(e) => setMessageTitle(e.target.value)}
            />
            <Textarea
              label="Message Body"
              rows={3}
              required
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
            />

            <Button type="submit" variant="primary" className="w-full">
              <Send className="h-4 w-4" />
              Send Campaign (Respects Quiet Hours)
            </Button>
          </form>
        </Card>

        <Card className="p-6 lg:col-span-7">
          <h2 className="font-semibold">Campaign History & Delivery Breakdown</h2>
          <div className="mt-4 space-y-3">
            {(data?.campaigns ?? []).length === 0 ? (
              <p className="py-10 text-center text-sm text-[#5F5F59]">No campaigns launched yet.</p>
            ) : (
              data?.campaigns.map((c) => (
                <div
                  key={c._id}
                  className="rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{c.name}</p>
                      <p className="text-xs text-[#5F5F59]">
                        {c.type} · {c.audience} · {c.channel}
                      </p>
                    </div>
                    <Badge variant="success">{c.status}</Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-[#F1F1ED] p-2">
                      <p className="text-[#5F5F59]">Targeted</p>
                      <p className="font-bold">{c.stats?.targeted ?? 0}</p>
                    </div>
                    <div className="rounded-lg bg-[#F1F1ED] p-2">
                      <p className="text-[#5F5F59]">Delivered</p>
                      <p className="font-bold text-[#22C55E]">{c.stats?.delivered ?? 0}</p>
                    </div>
                    <div className="rounded-lg bg-[#F1F1ED] p-2">
                      <p className="text-[#5F5F59]">Quiet Delayed</p>
                      <p className="font-bold text-[#111111]">{c.stats?.delayedQuietHours ?? 0}</p>
                    </div>
                    <div className="rounded-lg bg-[#F1F1ED] p-2">
                      <p className="text-[#5F5F59]">Cap Skipped</p>
                      <p className="font-bold text-amber-300">{c.stats?.skippedFrequencyCap ?? 0}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
