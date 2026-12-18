import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft,
  Download,
  ExternalLink,
  Pause,
  Play,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { apiRequest, buildApiUrl, getAccessToken, getActiveBusinessId } from '@/lib/api';
import type { EventDoc } from './EventsPage';

interface ParticipantRow {
  _id: string;
  isNewCustomer: boolean;
  stampsAwarded: number;
  pointsAwarded: number;
  rewardSummary: string;
  checkedInAt: string;
  customerId?: {
    _id: string;
    firstName: string;
    email?: string;
    whatsapp?: string;
    segment?: string;
  };
}

export function EventDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['event-detail', id],
    queryFn: () =>
      apiRequest<{ event: EventDoc & { qrDataUrl: string }; participants: ParticipantRow[] }>(
        `/events/${id}`,
      ),
    enabled: Boolean(id),
  });

  async function setStatus(status: EventDoc['status']) {
    if (!id) return;
    await apiRequest(`/events/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await queryClient.invalidateQueries({ queryKey: ['event-detail', id] });
    await queryClient.invalidateQueries({ queryKey: ['events'] });
  }

  async function downloadCsv() {
    if (!id) return;
    const res = await fetch(buildApiUrl(`/events/${id}/participants/export`), {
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
    a.download = `${data?.event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'event'}-participants.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl bg-white" />
        <div className="h-64 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  const { event, participants } = data;
  const existingCount = Math.max(0, event.participantsCount - event.newCustomersCount);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard/events"
          className="inline-flex items-center gap-1 text-sm font-semibold text-[#5F5F59] hover:text-[#111111]"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Events
        </Link>

        <div className="flex flex-wrap gap-2">
          {event.status === 'live' || event.status === 'scheduled' ? (
            <Button variant="outline" size="sm" onClick={() => void setStatus('paused')}>
              <Pause className="h-3.5 w-3.5" />
              Pause Event
            </Button>
          ) : event.status === 'paused' || event.status === 'draft' ? (
            <Button variant="primary" size="sm" onClick={() => void setStatus('live')}>
              <Play className="h-3.5 w-3.5" />
              Activate / Resume
            </Button>
          ) : null}
          {event.status !== 'cancelled' && event.status !== 'completed' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void setStatus('cancelled')}
              className="text-rose-600"
            >
              <XCircle className="h-3.5 w-3.5" />
              Cancel Event
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => void downloadCsv()}>
            <Download className="h-3.5 w-3.5" />
            Export Participants CSV
          </Button>
        </div>
      </div>

      {/* Hero + Stats */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-5 p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={event.status === 'live' ? 'success' : 'primary'}>
              {event.status.toUpperCase()}
            </Badge>
            <span className="text-xs text-[#5F5F59]">
              {new Date(event.startAt).toLocaleString()} — {new Date(event.endAt).toLocaleString()}
            </span>
          </div>

          <div>
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">{event.name}</h1>
            {event.description && <p className="mt-1 text-sm text-[#5F5F59]">{event.description}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-[#B8F000] p-4">
              <p className="text-[11px] font-bold uppercase text-[#111111]/70">Participants</p>
              <p className="mt-1 font-display text-3xl font-extrabold">{event.participantsCount}</p>
            </div>
            <div className="rounded-2xl bg-[#F4F3EE] p-4">
              <p className="text-[11px] font-bold uppercase text-[#5F5F59]">New Acquired</p>
              <p className="mt-1 font-display text-3xl font-extrabold">{event.newCustomersCount}</p>
            </div>
            <div className="rounded-2xl bg-[#F4F3EE] p-4">
              <p className="text-[11px] font-bold uppercase text-[#5F5F59]">Returning</p>
              <p className="mt-1 font-display text-3xl font-extrabold">{existingCount}</p>
            </div>
            <div className="rounded-2xl bg-[#111111] p-4 text-white">
              <p className="text-[11px] font-bold uppercase text-white/70">Stamps / Unlocks</p>
              <p className="mt-1 font-display text-3xl font-extrabold">
                {event.stampsAwardedTotal} <span className="text-sm font-semibold text-[#B8F000]">({event.rewardsUnlockedTotal} rewards)</span>
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] p-4 text-xs">
            <p className="font-bold text-[#111111]">Configured Reward Rule</p>
            <p className="mt-0.5 text-[#5F5F59]">
              <Sparkles className="mr-1 inline h-3.5 w-3.5" />
              {event.rewardSummary} · Limit {event.perCustomerLimit} check-in per customer · Eligible: {event.eligibleGroup}
            </p>
          </div>
        </Card>

        {/* Event QR Card */}
        <Card className="flex flex-col items-center justify-between p-6 text-center lg:col-span-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#5F5F59]">Event Check-In QR</p>
            <p className="mt-1 text-xs text-[#5F5F59]">Print or display at the counter during the event.</p>
          </div>

          <img
            src={event.qrDataUrl}
            alt="Event QR Code"
            className="my-4 h-48 w-48 rounded-2xl border border-[#E3E3DD] bg-white p-2"
          />

          <div className="flex w-full flex-col gap-2">
            <a
              href={event.qrDataUrl}
              download={`event-${event.qrToken}.png`}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#B8F000] text-xs font-bold text-[#111111]"
            >
              <Download className="h-4 w-4" />
              Download Event QR
            </a>
            <a
              href={`/event/${event.qrToken}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#E3E3DD] text-xs font-bold text-[#111111]"
            >
              <ExternalLink className="h-4 w-4" />
              Open Public Check-In URL
            </a>
          </div>
        </Card>
      </div>

      {/* Participant List */}
      <Card className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <Users className="h-5 w-5" />
            Check-In Participants ({participants.length})
          </h2>
        </div>

        {participants.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5F5F59]">
            No customer check-ins yet for this event. Share or display your Event QR code to start collecting check-ins.
          </p>
        ) : (
          <div className="space-y-2.5">
            {participants.map((p) => (
              <div
                key={p._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E3E3DD] bg-[#F4F3EE]/60 px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    {p.customerId?._id ? (
                      <Link
                        to={`/dashboard/customers/${p.customerId._id}`}
                        className="font-bold text-[#111111] hover:underline"
                      >
                        {p.customerId.firstName}
                      </Link>
                    ) : (
                      <span className="font-bold text-[#111111]">Guest</span>
                    )}
                    {p.isNewCustomer && <Badge variant="success">New Customer</Badge>}
                  </div>
                  <p className="text-xs text-[#5F5F59]">
                    {p.customerId?.email || p.customerId?.whatsapp || 'Guest Pass'} ·{' '}
                    {new Date(p.checkedInAt).toLocaleString()}
                  </p>
                </div>

                <div className="text-right text-xs">
                  <p className="font-bold text-[#111111]">
                    {p.stampsAwarded > 0
                      ? `+${p.stampsAwarded} stamps`
                      : p.pointsAwarded > 0
                        ? `+${p.pointsAwarded} pts`
                        : 'Voucher Issued'}
                  </p>
                  <p className="text-[#5F5F59]">{p.rewardSummary}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
