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
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => apiRequest<CampaignsPayload>('/campaigns'),
  });

  const [name, setName] = useState('Weekend Double Stamp Alert');
  const [type, setType] = useState<'broadcast' | 'win_back' | 'birthday' | 'review_request'>('broadcast');
  const [audience, setAudience] = useState<'all' | 'regulars' | 'close_to_reward' | 'inactive'>('all');
  const [channel, setChannel] = useState<'wallet_lockscreen' | 'email' | 'whatsapp'>('wallet_lockscreen');
  const [messageTitle, setMessageTitle] = useState('Bonus Stamp Today');
  const [messageBody, setMessageBody] = useState('Drop by before 6pm for a bonus stamp on your card.');
  const [sending, setSending] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function createAndSend(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setNotice(null);
    try {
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
      setNotice({ ok: true, text: `Message "${name}" queued for delivery.` });
      await queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to send campaign',
      });
    } finally {
      setSending(false);
    }
  }

  async function scanOverdue() {
    setScanning(true);
    setNotice(null);
    try {
      const res = await apiRequest<{ overdueCount: number }>('/campaigns/win-back/scan', {
        method: 'POST',
      });
      setNotice({
        ok: true,
        text: `Found ${res.overdueCount} overdue customer(s) ready for a win-back nudge.`,
      });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to scan overdue customers',
      });
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Messages</h1>
          <p className="text-sm text-[#5F5F59]">
            Send lock-screen updates or emails to regulars while respecting quiet hours.
          </p>
        </div>
        <Button variant="outline" size="sm" isLoading={scanning} onClick={() => void scanOverdue()}>
          <RefreshCw className="h-4 w-4" />
          Check Overdue Customers
        </Button>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            notice.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-rose-300 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {isError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          <span>Unable to load messages.</span>
          <button type="button" onClick={() => void refetch()} className="font-bold underline">
            Retry
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Megaphone className="h-4 w-4 text-[#111111]" />
            Send a Message
          </h2>
          <form onSubmit={createAndSend} className="mt-4 space-y-4">
            <Input
              label="Campaign Name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Type"
                value={type}
                onChange={(e) => setType(e.target.value as typeof type)}
                options={[
                  { value: 'broadcast', label: 'Announcement' },
                  { value: 'win_back', label: 'Win-Back' },
                  { value: 'birthday', label: 'Birthday' },
                  { value: 'review_request', label: 'Review Request' },
                ]}
              />
              <Select
                label="Who receives it"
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
              label="Channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as typeof channel)}
              options={[
                { value: 'wallet_lockscreen', label: 'Wallet Lock Screen Notification' },
                { value: 'email', label: 'Email' },
                { value: 'whatsapp', label: 'WhatsApp (Setup required)' },
              ]}
            />

            <Input
              label="Title"
              required
              value={messageTitle}
              onChange={(e) => setMessageTitle(e.target.value)}
            />
            <Textarea
              label="Message"
              rows={3}
              required
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
            />

            <Button type="submit" variant="primary" isLoading={sending} className="w-full">
              <Send className="h-4 w-4" />
              Send Message
            </Button>
          </form>
        </Card>

        <Card className="p-6 lg:col-span-7">
          <h2 className="font-semibold">Sent Messages</h2>
          <div className="mt-4 space-y-3">
            {isLoading ? (
              <div className="h-32 animate-pulse rounded-xl bg-[#F4F3EE]" />
            ) : (data?.campaigns ?? []).length === 0 ? (
              <p className="py-10 text-center text-sm text-[#5F5F59]">
                No messages sent yet. Use the form on the left to reach your regulars.
              </p>
            ) : (
              data?.campaigns.map((c) => (
                <div
                  key={c._id}
                  className="rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{c.name}</p>
                      <p className="text-xs capitalize text-[#5F5F59]">
                        {c.type.replace('_', ' ')} · {c.audience.replace(/_/g, ' ')} ·{' '}
                        {c.channel.replace('_', ' ')}
                      </p>
                    </div>
                    <Badge variant="success">{c.status}</Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-white p-2">
                      <p className="text-[#5F5F59]">Targeted</p>
                      <p className="font-bold text-[#111111]">{c.stats?.targeted ?? 0}</p>
                    </div>
                    <div className="rounded-lg bg-white p-2">
                      <p className="text-[#5F5F59]">Sent</p>
                      <p className="font-bold text-emerald-700">{c.stats?.delivered ?? 0}</p>
                    </div>
                    <div className="rounded-lg bg-white p-2">
                      <p className="text-[#5F5F59]">Quiet Delayed</p>
                      <p className="font-bold text-[#111111]">{c.stats?.delayedQuietHours ?? 0}</p>
                    </div>
                    <div className="rounded-lg bg-white p-2">
                      <p className="text-[#5F5F59]">Cap Skipped</p>
                      <p className="font-bold text-amber-800">{c.stats?.skippedFrequencyCap ?? 0}</p>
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
