import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  List,
  Pause,
  Play,
  Plus,
  QrCode,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import QRCode from 'qrcode';
import type { EventEligibleGroup, EventOtherRewardKind, EventRewardMode, EventStatus } from '@fourthvisit/shared';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { useDashboard } from '@/context/DashboardContext';
import { apiRequest } from '@/lib/api';

export interface EventDoc {
  _id: string;
  name: string;
  description?: string;
  bannerUrl?: string;
  startAt: string;
  endAt: string;
  rewardMode: EventRewardMode;
  normalStamps: number;
  bonusStamps: number;
  otherReward?: {
    kind: EventOtherRewardKind;
    title: string;
    pointsValue?: number;
    discountText?: string;
  };
  maxParticipants: number | null;
  perCustomerLimit: number;
  eligibleGroup: EventEligibleGroup;
  visibility: 'public' | 'members_only' | 'private_qr';
  status: EventStatus;
  qrToken: string;
  checkinUrl?: string;
  rewardSummary?: string;
  participantsCount: number;
  newCustomersCount: number;
  stampsAwardedTotal: number;
  pointsAwardedTotal: number;
  rewardsUnlockedTotal: number;
  locationIds: string[];
  createdAt: string;
}

const STATUS_BADGE: Record<EventStatus, 'success' | 'primary' | 'warning' | 'danger' | 'default'> = {
  live: 'success',
  scheduled: 'primary',
  draft: 'default',
  paused: 'warning',
  completed: 'default',
  cancelled: 'danger',
};

function toLocalDatetimeInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 3600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EventsPage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { selectedLocationId } = useDashboard();

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(params.get('create') === '1');
  const [editingEvent, setEditingEvent] = useState<EventDoc | null>(null);
  const [qrPreview, setQrPreview] = useState<{ event: EventDoc; dataUrl: string } | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Calendar month cursor
  const [calCursor, setCalCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startAt, setStartAt] = useState(() => toLocalDatetimeInput());
  const [endAt, setEndAt] = useState(() =>
    toLocalDatetimeInput(new Date(Date.now() + 24 * 3600_000).toISOString()),
  );
  const [rewardMode, setRewardMode] = useState<EventRewardMode>('bonus_stack');
  const [normalStamps, setNormalStamps] = useState(1);
  const [bonusStamps, setBonusStamps] = useState(3);
  const [otherKind, setOtherKind] = useState<EventOtherRewardKind>('bonus_points');
  const [otherTitle, setOtherTitle] = useState('Double Event Bonus');
  const [otherPoints, setOtherPoints] = useState(100);
  const [maxParticipants, setMaxParticipants] = useState('');
  const [perCustomerLimit, setPerCustomerLimit] = useState(1);
  const [eligibleGroup, setEligibleGroup] = useState<EventEligibleGroup>('all');
  const [visibility, setVisibility] = useState<'public' | 'members_only' | 'private_qr'>('public');
  const [eventStatus, setEventStatus] = useState<EventStatus>('scheduled');
  const [locationId, setLocationId] = useState<string>('all');

  useEffect(() => {
    if (params.get('create') === '1') {
      openCreateModal();
      const next = new URLSearchParams(params);
      next.delete('create');
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events', statusFilter, selectedLocationId],
    queryFn: () =>
      apiRequest<EventDoc[]>(
        `/events?status=${statusFilter}&locationId=${selectedLocationId}`,
      ),
  });

  function openCreateModal(prefillDate?: Date) {
    setEditingEvent(null);
    setName('');
    setDescription('');
    const baseStart = prefillDate
      ? new Date(prefillDate.getFullYear(), prefillDate.getMonth(), prefillDate.getDate(), 10, 0)
      : new Date(Date.now() + 3600_000);
    const baseEnd = new Date(baseStart.getTime() + 8 * 3600_000);
    setStartAt(toLocalDatetimeInput(baseStart.toISOString()));
    setEndAt(toLocalDatetimeInput(baseEnd.toISOString()));
    setRewardMode('bonus_stack');
    setNormalStamps(1);
    setBonusStamps(3);
    setOtherKind('bonus_points');
    setOtherTitle('Special Event Treat');
    setOtherPoints(100);
    setMaxParticipants('');
    setPerCustomerLimit(1);
    setEligibleGroup('all');
    setVisibility('public');
    setEventStatus('scheduled');
    setLocationId(selectedLocationId !== 'all' ? selectedLocationId : 'all');
    setModalOpen(true);
  }

  function openEditModal(ev: EventDoc) {
    setEditingEvent(ev);
    setName(ev.name);
    setDescription(ev.description || '');
    setStartAt(toLocalDatetimeInput(ev.startAt));
    setEndAt(toLocalDatetimeInput(ev.endAt));
    setRewardMode(ev.rewardMode);
    setNormalStamps(ev.normalStamps);
    setBonusStamps(ev.bonusStamps);
    setOtherKind(ev.otherReward?.kind ?? 'bonus_points');
    setOtherTitle(ev.otherReward?.title ?? 'Special Event Treat');
    setOtherPoints(ev.otherReward?.pointsValue ?? 100);
    setMaxParticipants(ev.maxParticipants ? String(ev.maxParticipants) : '');
    setPerCustomerLimit(ev.perCustomerLimit);
    setEligibleGroup(ev.eligibleGroup);
    setVisibility(ev.visibility);
    setEventStatus(ev.status);
    setLocationId(ev.locationIds?.[0] ?? 'all');
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        name,
        description,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        locationIds: locationId !== 'all' ? [locationId] : [],
        rewardMode,
        normalStamps,
        bonusStamps,
        otherReward:
          rewardMode === 'other'
            ? {
                kind: otherKind,
                title: otherTitle,
                pointsValue: otherPoints,
              }
            : undefined,
        maxParticipants: maxParticipants ? Number(maxParticipants) : null,
        perCustomerLimit,
        eligibleGroup,
        visibility,
        status: eventStatus,
      };

      if (editingEvent) {
        await apiRequest(`/events/${editingEvent._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setNotice({ ok: true, text: `Updated "${name}".` });
      } else {
        await apiRequest('/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotice({ ok: true, text: `Event "${name}" created with its own check-in QR code!` });
      }
      setModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      await queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Unable to save event' });
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(ev: EventDoc, status: EventStatus) {
    try {
      await apiRequest(`/events/${ev._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setNotice({ ok: true, text: `Event "${ev.name}" marked ${status}.` });
      await queryClient.invalidateQueries({ queryKey: ['events'] });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Status update failed' });
    }
  }

  async function duplicateEvent(ev: EventDoc) {
    try {
      await apiRequest(`/events/${ev._id}/duplicate`, { method: 'POST' });
      setNotice({ ok: true, text: `Duplicated "${ev.name}" as draft.` });
      await queryClient.invalidateQueries({ queryKey: ['events'] });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Duplicate failed' });
    }
  }

  async function openQrModal(ev: EventDoc) {
    const url = ev.checkinUrl || `${window.location.origin}/event/${ev.qrToken}`;
    const dataUrl = await QRCode.toDataURL(url, {
      width: 480,
      margin: 2,
      color: { dark: '#111111', light: '#FFFFFF' },
    });
    setQrPreview({ event: { ...ev, checkinUrl: url }, dataUrl });
  }

  // Build calendar grid for current month
  const calendarDays = useMemo(() => {
    const year = calCursor.getFullYear();
    const month = calCursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ date: Date | null }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ date: null });
    for (let d = 1; d <= daysInMonth; d++) cells.push({ date: new Date(year, month, d) });
    return cells;
  }, [calCursor]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#5F5F59]">
            Core Retention Engine
          </p>
          <h1 className="font-display mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Events & QR Check-Ins
          </h1>
          <p className="mt-1 text-sm text-[#5F5F59]">
            Run special events with instant QR codes that award bonus stamps, replacement stamps, or perks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#F4F3EE] p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                viewMode === 'list' ? 'bg-white text-[#111111] shadow-xs' : 'text-[#5F5F59]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                viewMode === 'calendar' ? 'bg-white text-[#111111] shadow-xs' : 'text-[#5F5F59]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Calendar
            </button>
          </div>
          <Button variant="primary" size="sm" onClick={() => openCreateModal()}>
            <Plus className="h-4 w-4" />
            Create Event
          </Button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            notice.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-rose-300 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Status Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(['all', 'live', 'scheduled', 'draft', 'paused', 'completed', 'cancelled'] as const).map(
          (st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                statusFilter === st
                  ? 'bg-[#111111] text-white'
                  : 'border border-[#E3E3DD] bg-white text-[#5F5F59] hover:text-[#111111]'
              }`}
            >
              {st}
            </button>
          ),
        )}
      </div>

      {/* Calendar View */}
      {viewMode === 'calendar' ? (
        <Card className="p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">
              {calCursor.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setCalCursor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
                }
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setCalCursor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
                }
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="min-w-[560px]">
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-[#5F5F59]">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-1.5">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {calendarDays.map((cell, idx) => {
                  if (!cell.date) {
                    return (
                      <div key={`empty-${idx}`} className="min-h-[82px] rounded-xl bg-[#F4F3EE]/40" />
                    );
                  }
                  const dayStart = new Date(cell.date);
                  dayStart.setHours(0, 0, 0, 0);
                  const dayEnd = new Date(cell.date);
                  dayEnd.setHours(23, 59, 59, 999);
                  const dayEvents = events.filter((ev) => {
                    const s = new Date(ev.startAt);
                    const e = new Date(ev.endAt);
                    return s <= dayEnd && e >= dayStart;
                  });
                  return (
                    <div
                      key={cell.date.toISOString()}
                      className="group flex min-h-[88px] flex-col justify-between rounded-xl border border-[#E3E3DD] bg-white p-1.5 hover:border-[#111111]/40"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#111111]">{cell.date.getDate()}</span>
                        <button
                          type="button"
                          aria-label={`Create event on ${cell.date.toLocaleDateString()}`}
                          title="Create event on this day"
                          onClick={() => openCreateModal(cell.date!)}
                          className="rounded p-1 text-[#5F5F59] opacity-100 transition hover:bg-[#B8F000] hover:text-[#111111] sm:opacity-0 sm:group-hover:opacity-100"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-1 space-y-1">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <Link
                            key={ev._id}
                            to={`/dashboard/events/${ev._id}`}
                            className="block truncate rounded-md bg-[#B8F000]/40 px-1.5 py-0.5 text-[10px] font-bold text-[#111111] hover:bg-[#B8F000]"
                          >
                            {ev.name}
                          </Link>
                        ))}
                        {dayEvents.length > 2 && (
                          <span className="block px-1 text-[10px] text-[#5F5F59]">
                            +{dayEvents.length - 2} more
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>
      ) : isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <Card className="p-8 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-[#111111]" />
          <h2 className="mt-3 font-display text-xl font-bold">No events created yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#5F5F59]">
            Launch a Weekend Special, Grand Opening, or Customer Appreciation Day with a scannable event QR code.
          </p>
          <Button variant="primary" className="mt-5" onClick={() => openCreateModal()}>
            <Plus className="h-4 w-4" />
            Create Your First Event
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((ev) => (
            <Card key={ev._id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Badge variant={STATUS_BADGE[ev.status]}>{ev.status.toUpperCase()}</Badge>
                    <Link
                      to={`/dashboard/events/${ev._id}`}
                      className="mt-2 block font-display text-xl font-bold text-[#111111] hover:underline"
                    >
                      {ev.name}
                    </Link>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void openQrModal(ev)}
                    title="Show Event QR"
                  >
                    <QrCode className="h-4 w-4" />
                    QR
                  </Button>
                </div>

                {ev.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-[#5F5F59]">{ev.description}</p>
                )}

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#F4F3EE] p-3 text-xs">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-[#5F5F59]">Starts</p>
                    <p className="font-semibold text-[#111111]">
                      {new Date(ev.startAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-[#5F5F59]">Ends</p>
                    <p className="font-semibold text-[#111111]">
                      {new Date(ev.endAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div className="col-span-2 border-t border-[#E3E3DD] pt-2">
                    <p className="text-[10px] font-bold uppercase text-[#5F5F59]">Event Reward</p>
                    <p className="font-bold text-[#111111]">{ev.rewardSummary}</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#5F5F59]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#111111]">
                    <Users className="h-3.5 w-3.5" />
                    {ev.participantsCount}
                    {ev.maxParticipants ? ` / ${ev.maxParticipants}` : ''} checked in
                  </span>
                  <span>{ev.stampsAwardedTotal} stamps issued</span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E3E3DD] pt-3">
                <Link to={`/dashboard/events/${ev._id}`}>
                  <Button variant="primary" size="sm">
                    Manage
                  </Button>
                </Link>
                <Button variant="outline" size="sm" onClick={() => openEditModal(ev)}>
                  Edit
                </Button>
                {ev.status === 'live' || ev.status === 'scheduled' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void updateStatus(ev, 'paused')}
                  >
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </Button>
                ) : ev.status === 'paused' || ev.status === 'draft' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void updateStatus(ev, 'live')}
                  >
                    <Play className="h-3.5 w-3.5" />
                    Resume
                  </Button>
                ) : null}
                <Button variant="ghost" size="sm" onClick={() => void duplicateEvent(ev)}>
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate
                </Button>
                {ev.status !== 'cancelled' && ev.status !== 'completed' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void updateStatus(ev, 'cancelled')}
                    className="text-rose-600"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? `Edit "${editingEvent.name}"` : 'Create Special Event'}
        className="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Event Name"
            required
            placeholder="e.g. Weekend Double Stamp Night"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <Textarea
            label="Event Description"
            placeholder="Tell customers what makes this event special…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Start Date & Time"
              type="datetime-local"
              required
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
            />
            <Input
              label="End Date & Time"
              type="datetime-local"
              required
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
            />
          </div>

          {/* Reward Mode Configuration */}
          <div className="space-y-3 rounded-2xl border border-[#E3E3DD] bg-[#F4F3EE] p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#111111]">
              New Event Card Starting Stamps / Reward
            </p>
            <p className="text-[11px] text-[#5F5F59]">
              Everyone who scans this Event QR during event timings (including existing regulars) gets a brand-new separate loyalty card starting with these stamps.
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {[
                {
                  id: 'bonus_stack' as const,
                  title: 'Option A: Bonus Stamps',
                  desc: 'New card with normal + bonus stamps',
                },
                {
                  id: 'replace_normal' as const,
                  title: 'Option B: Fixed Event Stamps',
                  desc: 'New card starts with exact event stamps',
                },
                {
                  id: 'other' as const,
                  title: 'Option C: Other Reward',
                  desc: 'New card with points or voucher',
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRewardMode(opt.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    rewardMode === opt.id
                      ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                      : 'border-[#E3E3DD] bg-white text-[#5F5F59]'
                  }`}
                >
                  <p className="text-xs font-bold text-[#111111]">{opt.title}</p>
                  <p className="mt-0.5 text-[11px]">{opt.desc}</p>
                </button>
              ))}
            </div>

            {rewardMode === 'bonus_stack' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Normal Visit Stamp"
                  type="number"
                  min={0}
                  max={10}
                  value={normalStamps}
                  onChange={(e) => setNormalStamps(Number(e.target.value))}
                />
                <Input
                  label="Event Bonus Stamps"
                  type="number"
                  min={1}
                  max={25}
                  value={bonusStamps}
                  onChange={(e) => setBonusStamps(Number(e.target.value))}
                />
                <p className="text-xs font-semibold text-[#111111] sm:col-span-2">
                  Customer receives a new separate card starting with {normalStamps + bonusStamps} stamps
                </p>
              </div>
            )}

            {rewardMode === 'replace_normal' && (
              <div>
                <Input
                  label="Event Stamps Awarded (Replaces Normal Stamp)"
                  type="number"
                  min={1}
                  max={25}
                  value={bonusStamps}
                  onChange={(e) => setBonusStamps(Number(e.target.value))}
                />
              </div>
            )}

            {rewardMode === 'other' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  label="Reward Type"
                  value={otherKind}
                  onChange={(e) => setOtherKind(e.target.value as EventOtherRewardKind)}
                  options={[
                    { value: 'bonus_points', label: 'Bonus Points' },
                    { value: 'double_points', label: 'Double Points' },
                    { value: 'free_reward', label: 'Free Reward Voucher' },
                    { value: 'discount_coupon', label: 'Discount Coupon' },
                    { value: 'special_offer', label: 'Special Offer' },
                    { value: 'custom', label: 'Custom Event Reward' },
                  ]}
                />
                <Input
                  label="Reward Title"
                  value={otherTitle}
                  onChange={(e) => setOtherTitle(e.target.value)}
                />
                {otherKind === 'bonus_points' && (
                  <Input
                    label="Bonus Points Amount"
                    type="number"
                    min={1}
                    value={otherPoints}
                    onChange={(e) => setOtherPoints(Number(e.target.value))}
                  />
                )}
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Max Participants (optional)"
              type="number"
              min={1}
              placeholder="Unlimited"
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(e.target.value)}
            />
            <Input
              label="Per-Customer Limit"
              type="number"
              min={1}
              max={20}
              value={perCustomerLimit}
              onChange={(e) => setPerCustomerLimit(Number(e.target.value))}
            />
            <Select
              label="Eligible Customers"
              value={eligibleGroup}
              onChange={(e) => setEligibleGroup(e.target.value as EventEligibleGroup)}
              options={[
                { value: 'all', label: 'All Customers' },
                { value: 'new', label: 'New Customers Only' },
                { value: 'regular', label: 'Regulars (2+ visits)' },
                { value: 'loyal', label: 'VIP Loyal (4+ visits)' },
              ]}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'public' | 'members_only' | 'private_qr')}
              options={[
                { value: 'public', label: 'Public (Allow New Signups)' },
                { value: 'members_only', label: 'Members Only' },
                { value: 'private_qr', label: 'Private QR Invite' },
              ]}
            />
            <Select
              label="Initial Status"
              value={eventStatus}
              onChange={(e) => setEventStatus(e.target.value as EventStatus)}
              options={[
                { value: 'scheduled', label: 'Scheduled / Auto-Live' },
                { value: 'draft', label: 'Save as Draft' },
                { value: 'paused', label: 'Paused' },
              ]}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={saving}>
              {editingEvent ? 'Save Changes' : 'Publish Event & Generate QR'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Event QR Modal */}
      <Modal
        open={Boolean(qrPreview)}
        onClose={() => setQrPreview(null)}
        title={qrPreview ? `${qrPreview.event.name} — Event QR` : 'Event QR'}
      >
        {qrPreview && (
          <div className="space-y-4 text-center">
            <p className="text-xs text-[#5F5F59]">
              Display this QR at your venue. Scanning awards <strong>{qrPreview.event.rewardSummary}</strong>.
            </p>
            <img
              src={qrPreview.dataUrl}
              alt="Event check-in QR"
              className="mx-auto h-64 w-64 rounded-2xl border border-[#E3E3DD] bg-white p-3"
            />
            <div className="rounded-xl bg-[#F4F3EE] p-2.5 text-[11px] font-mono break-all">
              {qrPreview.event.checkinUrl}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <a
                href={qrPreview.dataUrl}
                download={`event-qr-${qrPreview.event.qrToken}.png`}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#B8F000] px-4 text-xs font-bold text-[#111111]"
              >
                <Download className="h-3.5 w-3.5" />
                Download PNG
              </a>
              <a
                href={`/event/${qrPreview.event.qrToken}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E3E3DD] px-4 text-xs font-bold text-[#111111]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Test Check-In Page
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
