import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Gift, Sparkles, Stamp, Wallet } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { SpinWheel } from '@/components/loyalty/SpinWheel';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import type {
  CouponConfig,
  LevelsConfig,
  MembershipConfig,
  PointsConfig,
  PrepaidConfig,
  SpinToWinConfig,
  VisitPackConfig,
} from '@fourthvisit/shared';

interface PopulatedProgram {
  _id: string;
  name: string;
  cardType: string;
  appearance?: {
    shopName?: string;
    primaryColor?: string;
    secondaryColor?: string;
  };
  stampConfig?: {
    totalStamps: number;
    rewardName: string;
  };
  spinToWinConfig?: SpinToWinConfig;
  pointsConfig?: PointsConfig;
  levelsConfig?: LevelsConfig;
  prepaidConfig?: PrepaidConfig;
  membershipConfig?: MembershipConfig;
  visitPackConfig?: VisitPackConfig;
  couponConfig?: CouponConfig;
}

interface DetailCard {
  _id: string;
  cardType: string;
  publicToken: string;
  serialNumber: string;
  status: string;
  currentStamps: number;
  pointsBalance: number;
  currentTierName?: string;
  prepaidBalanceCents: number;
  spinCredits: number;
  visitsTowardSpin?: number;
  membershipVisitsRemaining: number;
  membershipPeriodEnd?: string;
  visitPackRemaining: number;
  visitPackExpiresAt?: string;
  couponRedeemedAt?: string;
  couponExpiresAt?: string;
  appleWalletRegisteredDevices?: Array<{ deviceLibraryIdentifier: string }>;
  googleWalletObjectId?: string;
  programId?: PopulatedProgram;
}

interface StaffRef {
  _id: string;
  name?: string;
  role?: string;
}

interface CustomerDetailResponse {
  customer: {
    _id: string;
    firstName: string;
    email?: string;
    whatsapp?: string;
    birthdayMonth?: number;
    birthdayDay?: number;
    referralCode?: string;
    totalVisits: number;
    totalSpentCents: number;
    averageVisitIntervalDays?: number;
    lastVisitAt?: string;
    segment: 'new' | 'regular' | 'at_risk' | 'lapsed';
    status?: 'active' | 'suspended' | 'deletion_requested' | 'deleted';
    internalNotes?: string;
    createdAt: string;
  };
  business?: {
    name: string;
    category: string;
    currency: string;
    averageTicketCents: number;
  };
  cards: DetailCard[];
  visits: Array<{
    _id: string;
    source: string;
    amountSpentCents: number;
    staffId?: StaffRef;
    createdAt: string;
  }>;
  redemptions: Array<{
    _id: string;
    rewardTitle: string;
    redemptionCode: string;
    status: string;
    staffId?: StaffRef;
    redeemedAt: string;
    createdAt: string;
  }>;
  stamps: Array<{
    _id: string;
    delta: number;
    balanceAfter: number;
    type: string;
    note?: string;
    staffId?: StaffRef;
    createdAt: string;
  }>;
  points: Array<{
    _id: string;
    delta: number;
    balanceAfter: number;
    type: string;
    note?: string;
    staffId?: StaffRef;
    createdAt: string;
  }>;
  referrals?: Array<{
    _id: string;
    status: string;
    referredCustomerId?: { firstName?: string; totalVisits?: number };
    createdAt: string;
  }>;
  eventCheckins?: Array<{
    _id: string;
    stampsAwarded: number;
    pointsAwarded: number;
    rewardSummary: string;
    checkedInAt: string;
    eventId?: { _id: string; name: string };
  }>;
  feedback?: Array<{
    _id: string;
    rating: number;
    comment?: string;
    ownerResponse?: string;
    createdAt: string;
  }>;
  messages?: Array<{
    _id: string;
    title: string;
    status: string;
    createdAt: string;
  }>;
}

interface TimelineEvent {
  id: string;
  kind: 'reward' | 'filled' | 'stamp' | 'points' | 'joined';
  label: string;
  actor?: string;
  timestamp: string;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatLastSeenSubtitle(
  totalVisits: number,
  avgIntervalDays?: number,
  lastVisitAt?: string,
  createdAt?: string,
): string {
  if (totalVisits === 0) {
    return createdAt
      ? `Joined ${new Date(createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}. No visits yet.`
      : 'No visits recorded yet.';
  }
  const visitWord = totalVisits === 1 ? 'visit' : 'visits';
  const intervalPart =
    avgIntervalDays && totalVisits >= 2
      ? `, every ${Math.max(1, Math.round(avgIntervalDays))} days`
      : '';
  let lastSeenPart = '';
  if (lastVisitAt) {
    const daysAgo = Math.floor((Date.now() - new Date(lastVisitAt).getTime()) / (24 * 60 * 60 * 1000));
    if (daysAgo <= 0) lastSeenPart = ' Last here today.';
    else if (daysAgo === 1) lastSeenPart = ' Last here yesterday.';
    else lastSeenPart = ` Last here ${daysAgo} days ago.`;
  }
  return `${totalVisits} ${visitWord}${intervalPart}.${lastSeenPart}`;
}

function formatCurrency(cents: number): string {
  const amount = cents / 100;
  const formatted =
    cents % 100 === 0
      ? amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })
      : amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `₹${formatted}`;
}

function StampStripVisual({
  totalStamps,
  currentStamps,
  accentColor,
  finalSlotIcon = 'gift',
}: {
  totalStamps: number;
  currentStamps: number;
  accentColor: string;
  finalSlotIcon?: 'gift' | 'wheel';
}) {
  const slots = Math.max(1, Math.min(20, totalStamps));
  const filled = Math.max(0, Math.min(slots, currentStamps));
  const cols = slots <= 6 ? slots : Math.ceil(slots / 2);
  const rows = slots <= 6 ? 1 : 2;
  const viewW = 1125;
  const viewH = rows === 1 ? 210 : 369;
  const padX = 50;
  const usableW = viewW - padX * 2;
  const cellW = usableW / cols;
  const radius = Math.min(62, cellW * 0.41);

  return (
    <div
      className="relative w-full overflow-hidden"
      style={{ aspectRatio: `${viewW} / ${viewH}` }}
    >
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="absolute inset-0 size-full"
        role="img"
        aria-label={`${filled} of ${slots} stamps`}
      >
        <rect width={viewW} height={viewH} fill="#E8F1E4" />
        {/* Subtle diagonal stripe texture matching reference card */}
        <defs>
          <pattern
            id="fv-diag-stripes"
            width="16"
            height="16"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="16"
              stroke="#1A1A1A"
              strokeOpacity="0.08"
              strokeWidth="1.5"
            />
          </pattern>
        </defs>
        <rect width={viewW} height={viewH} fill="url(#fv-diag-stripes)" />

        {Array.from({ length: slots }).map((_, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const cx = padX + col * cellW + cellW / 2;
          const cy = rows === 1 ? viewH / 2 : row === 0 ? viewH * 0.27 : viewH * 0.73;
          const isFilled = idx < filled;
          const isRewardSlot = idx === slots - 1;

          if (isFilled) {
            return (
              <g key={idx} transform={`translate(${cx}, ${cy}) rotate(-8)`}>
                <circle r={radius + 2} cy={3} fill="#000" fillOpacity="0.18" />
                <circle r={radius} fill={accentColor} />
                <circle
                  r={radius * 0.84}
                  fill="none"
                  stroke="#E8F1E4"
                  strokeWidth="2.8"
                />
                <path
                  d="M-16 1 L-5 12 L18 -12"
                  fill="none"
                  stroke="#E8F1E4"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            );
          }

          if (isRewardSlot) {
            return (
              <g key={idx} transform={`translate(${cx}, ${cy})`}>
                <circle
                  r={radius * 0.92}
                  fill={accentColor}
                  fillOpacity="0.16"
                  stroke={accentColor}
                  strokeWidth="3"
                  strokeDasharray="6 5"
                />
                <g transform="translate(-18,-18) scale(1.5)">
                  {finalSlotIcon === 'wheel' ? (
                    <path
                      d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z"
                      fill="none"
                      stroke="#1A1A1A"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                  ) : (
                    <>
                      <rect
                        x="4"
                        y="10"
                        width="16"
                        height="11"
                        rx="1.5"
                        fill="none"
                        stroke="#1A1A1A"
                        strokeWidth="1.8"
                      />
                      <rect
                        x="2"
                        y="6"
                        width="20"
                        height="4"
                        rx="1"
                        fill="none"
                        stroke="#1A1A1A"
                        strokeWidth="1.8"
                      />
                      <line
                        x1="12"
                        y1="6"
                        x2="12"
                        y2="21"
                        stroke="#1A1A1A"
                        strokeWidth="1.8"
                      />
                    </>
                  )}
                </g>
              </g>
            );
          }

          return (
            <g key={idx} transform={`translate(${cx}, ${cy})`}>
              <circle
                r={radius * 0.92}
                fill="none"
                stroke="#1A1A1A"
                strokeOpacity="0.38"
                strokeWidth="2.6"
                strokeDasharray="6 5"
              />
              <text
                x="0"
                y="11"
                fill="#1A1A1A"
                fillOpacity="0.52"
                fontSize="32"
                fontWeight="800"
                textAnchor="middle"
              >
                {idx + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['customer-detail', id],
    queryFn: () => apiRequest<CustomerDetailResponse>(`/customers/${id}`),
    enabled: Boolean(id),
  });

  const primaryCard = data?.cards[0];
  const program = primaryCard?.programId;

  const timelineEvents = useMemo<TimelineEvent[]>(() => {
    if (!data) return [];
    const totalStamps = program?.stampConfig?.totalStamps ?? 8;
    const events: TimelineEvent[] = [];

    for (const red of data.redemptions) {
      events.push({
        id: `red-${red._id}`,
        kind: 'reward',
        label: 'Had the reward',
        actor: red.staffId?.name,
        timestamp: red.redeemedAt || red.createdAt,
      });
    }

    for (const st of data.stamps) {
      if (st.type === 'redeem_reset') continue;
      if (st.type === 'earn' && st.balanceAfter >= totalStamps) {
        events.push({
          id: `filled-${st._id}`,
          kind: 'filled',
          label: 'Filled the card',
          timestamp: st.createdAt,
        });
      }
      const label =
        st.type === 'bonus_referral'
          ? 'Referral bonus stamp'
          : st.type === 'bonus_halfway'
            ? st.note || 'Halfway bonus unlocked'
            : st.delta > 1
              ? `Got a stamp, ${st.delta} at once`
              : 'Got a stamp';
      events.push({
        id: `stamp-${st._id}`,
        kind: 'stamp',
        label,
        actor: st.staffId?.name,
        timestamp: st.createdAt,
      });
    }

    for (const pt of data.points) {
      events.push({
        id: `pt-${pt._id}`,
        kind: 'points',
        label: pt.delta >= 0 ? `Earned ${pt.delta} pts` : `Redeemed ${Math.abs(pt.delta)} pts`,
        actor: pt.staffId?.name,
        timestamp: pt.createdAt,
      });
    }

    events.push({
      id: `joined-${data.customer._id}`,
      kind: 'joined',
      label: 'Joined',
      timestamp: data.customer.createdAt,
    });

    return events.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  }, [data, program?.stampConfig?.totalStamps]);

  async function giveStamps(stampCount: number) {
    if (!primaryCard || busy) return;
    setBusy(true);
    setToast(null);
    try {
      await apiRequest('/visits', {
        method: 'POST',
        body: JSON.stringify({
          cardId: primaryCard._id,
          stampCount,
          bypassCooldown: true,
        }),
      });
      const who = data?.customer.firstName ?? 'customer';
      const msg =
        primaryCard.cardType === 'spin_to_win'
          ? stampCount === 1
            ? `Gave ${who} 1 stamp!`
            : `Gave ${who} ${stampCount} stamps!`
          : primaryCard.cardType === 'points'
            ? `Awarded points to ${who}!`
            : primaryCard.cardType === 'membership'
              ? `Checked in ${who} (-1 membership visit).`
              : primaryCard.cardType === 'visit_pack'
                ? `Used 1 bundle visit for ${who}.`
                : primaryCard.cardType === 'coupon'
                  ? `Coupon redeemed for ${who}!`
                  : primaryCard.cardType === 'levels' || primaryCard.cardType === 'prepaid'
                    ? `Recorded visit for ${who}!`
                    : stampCount === 1
                      ? `Gave ${who} 1 stamp!`
                      : `Gave ${who} ${stampCount} stamps!`;
      setToast({ ok: true, text: msg });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      await refetch();
    } catch (err) {
      setToast({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to update card',
      });
    } finally {
      setBusy(false);
    }
  }

  async function grantBonusSpin() {
    if (!primaryCard || busy) return;
    setBusy(true);
    setToast(null);
    try {
      await apiRequest(`/loyalty-cards/${primaryCard._id}/grant-spin`, {
        method: 'POST',
        body: JSON.stringify({ count: 1 }),
      });
      setToast({ ok: true, text: `Awarded 1 bonus spin credit to ${data?.customer.firstName ?? 'customer'}!` });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      await refetch();
    } catch (err) {
      setToast({ ok: false, text: err instanceof Error ? err.message : 'Unable to award spin' });
    } finally {
      setBusy(false);
    }
  }

  async function redeemPointsThreshold(thresholdId: string, rewardLabel: string) {
    if (!primaryCard || busy) return;
    setBusy(true);
    setToast(null);
    try {
      await apiRequest(`/loyalty-cards/${primaryCard._id}/redeem-points`, {
        method: 'POST',
        body: JSON.stringify({ thresholdId }),
      });
      setToast({ ok: true, text: `Redeemed points reward: ${rewardLabel}!` });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      await refetch();
    } catch (err) {
      setToast({ ok: false, text: err instanceof Error ? err.message : 'Unable to redeem points reward' });
    } finally {
      setBusy(false);
    }
  }

  async function reloadVisitPack() {
    if (!primaryCard || busy) return;
    setBusy(true);
    setToast(null);
    try {
      await apiRequest(`/loyalty-cards/${primaryCard._id}/visit-pack/reload`, {
        method: 'POST',
      });
      setToast({ ok: true, text: 'Visit pack reloaded!' });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      await refetch();
    } catch (err) {
      setToast({ ok: false, text: err instanceof Error ? err.message : 'Unable to reload pack' });
    } finally {
      setBusy(false);
    }
  }

  async function redeemReward() {
    if (!primaryCard || busy) return;
    setBusy(true);
    setToast(null);
    try {
      await apiRequest(`/loyalty-cards/${primaryCard._id}/redeem-stamp`, {
        method: 'POST',
      });
      setToast({ ok: true, text: 'Reward redeemed and card reset!' });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      await refetch();
    } catch (err) {
      setToast({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to redeem reward',
      });
    } finally {
      setBusy(false);
    }
  }

  async function topUpPrepaid() {
    if (!primaryCard || busy) return;
    setBusy(true);
    setToast(null);
    try {
      await apiRequest(`/loyalty-cards/${primaryCard._id}/prepaid/topup`, {
        method: 'POST',
        body: JSON.stringify({ amountCents: 10000 }),
      });
      setToast({ ok: true, text: 'Prepaid balance topped up!' });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      await refetch();
    } catch (err) {
      setToast({
        ok: false,
        text: err instanceof Error ? err.message : 'Top-up failed',
      });
    } finally {
      setBusy(false);
    }
  }

  async function deleteThisCard() {
    if (!primaryCard || !data || busy) return;
    setBusy(true);
    try {
      await apiRequest(`/customers/${data.customer._id}/cards/${primaryCard._id}`, {
        method: 'DELETE',
      });
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      navigate('/dashboard/customers');
    } catch (err) {
      setToast({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to delete card',
      });
      setBusy(false);
    }
  }

  const [removeCount, setRemoveCount] = useState(1);
  const [removeReason, setRemoveReason] = useState('');
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [spinModalOpen, setSpinModalOpen] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [ownerWonPrize, setOwnerWonPrize] = useState<{ label: string; code: string } | null>(null);

  async function handleOwnerSpin() {
    if (!primaryCard || isSpinning) return;
    setOwnerWonPrize(null);
    setToast(null);
    try {
      const res = await apiRequest<{
        prize: { id: string; label: string };
        redemption: { redemptionCode: string };
      }>(`/loyalty-cards/${primaryCard._id}/spin`, { method: 'POST' });

      const prizes = program?.spinToWinConfig?.prizes ?? [];
      const winningIdx = Math.max(
        0,
        prizes.findIndex((p) => p.id === res.prize.id || p.label === res.prize.label),
      );
      const count = Math.max(2, prizes.length);
      const sliceAngle = 360 / count;
      const targetCenter = winningIdx * sliceAngle + sliceAngle / 2;
      const targetRemainder = (360 - targetCenter) % 360;
      const currentRemainder = ((wheelRotation % 360) + 360) % 360;
      const delta = ((targetRemainder - currentRemainder + 360) % 360) + 360 * 5;

      setIsSpinning(true);
      setWheelRotation((prev) => prev + delta);
      window.setTimeout(() => {
        setIsSpinning(false);
        setOwnerWonPrize({ label: res.prize.label, code: res.redemption.redemptionCode });
        setToast({
          ok: true,
          text: `Won ${res.prize.label} (Code: ${res.redemption.redemptionCode})! Card restarted at 0/${program?.spinToWinConfig?.visitsRequiredPerSpin ?? 1}.`,
        });
        void queryClient.invalidateQueries({ queryKey: ['customers'] });
        void refetch();
      }, 3650);
    } catch (err) {
      setIsSpinning(false);
      setToast({ ok: false, text: err instanceof Error ? err.message : 'Unable to spin wheel' });
    }
  }

  async function submitRemoveStamp(e: React.FormEvent) {
    e.preventDefault();
    if (!primaryCard || !data) return;
    const count = Math.max(1, Math.min(20, Math.round(Number(removeCount) || 1)));
    const reason = removeReason.trim();
    if (reason.length <= 2) {
      setToast({ ok: false, text: 'Please enter a short note (more than 2 characters).' });
      return;
    }
    if (primaryCard.currentStamps <= 0) {
      setToast({ ok: false, text: 'No stamps available to remove.' });
      return;
    }
    setBusy(true);
    setToast(null);
    try {
      await apiRequest(`/customers/${data.customer._id}/stamps/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          cardId: primaryCard._id,
          delta: -count,
          reason,
        }),
      });
      setRemoveReason('');
      setRemoveCount(1);
      setToast({
        ok: true,
        text: `Removed ${count} ${count === 1 ? 'stamp' : 'stamps'}.`,
      });
      await queryClient.invalidateQueries({ queryKey: ['customer-detail', id] });
    } catch (err) {
      setToast({ ok: false, text: err instanceof Error ? err.message : 'Unable to remove stamp' });
    } finally {
      setBusy(false);
    }
  }

  async function toggleSuspend() {
    if (!data) return;
    setBusy(true);
    try {
      const nextStatus = data.customer.status === 'suspended' ? 'active' : 'suspended';
      await apiRequest(`/customers/${data.customer._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setToast({ ok: true, text: `Customer marked ${nextStatus}.` });
      await queryClient.invalidateQueries({ queryKey: ['customer-detail', id] });
    } catch (err) {
      setToast({ ok: false, text: err instanceof Error ? err.message : 'Status update failed' });
    } finally {
      setBusy(false);
    }
  }

  async function saveInternalNotes() {
    if (!data || notesDraft === null) return;
    setBusy(true);
    try {
      await apiRequest(`/customers/${data.customer._id}/notes`, {
        method: 'PATCH',
        body: JSON.stringify({ internalNotes: notesDraft }),
      });
      setToast({ ok: true, text: 'Internal customer note saved.' });
      await queryClient.invalidateQueries({ queryKey: ['customer-detail', id] });
    } catch (err) {
      setToast({ ok: false, text: err instanceof Error ? err.message : 'Save notes failed' });
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) {
    return (
      <div className="py-12 text-center text-sm text-[#5F5F59]">Loading customer details…</div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-sm text-[#5F5F59]">Customer details could not be loaded.</p>
        <Link
          to="/dashboard/customers"
          className="inline-flex items-center gap-1 rounded-full bg-[#111111] px-5 py-2 text-sm font-semibold text-white"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Customers
        </Link>
      </div>
    );
  }

  const { customer, business, redemptions, visits } = data;
  const isSpinCard = primaryCard?.cardType === 'spin_to_win';
  const totalStamps = isSpinCard
    ? Math.max(1, program?.spinToWinConfig?.visitsRequiredPerSpin ?? 1)
    : (program?.stampConfig?.totalStamps ?? 8);
  const rewardName = program?.stampConfig?.rewardName ?? 'Free reward';
  const currentStamps = primaryCard?.currentStamps ?? 0;
  const remainingStamps = Math.max(0, totalStamps - currentStamps);
  const rewardReady = primaryCard?.cardType === 'stamp' && currentStamps >= totalStamps;
  const spinReady =
    isSpinCard && ((primaryCard?.spinCredits ?? 0) >= 1 || currentStamps >= totalStamps);
  const stampAccent =
    program?.appearance?.secondaryColor && program.appearance.secondaryColor !== '#B8F000'
      ? program.appearance.secondaryColor
      : '#3E8E5A';

  const recordedSpendCents =
    customer.totalSpentCents > 0
      ? customer.totalSpentCents
      : visits.reduce((sum, v) => sum + (v.amountSpentCents || 0), 0);
  const isLegacyDefaultTicket =
    business?.currency === 'USD' && business?.averageTicketCents === 1200;
  const effectiveAvgTicketCents =
    !business?.averageTicketCents || isLegacyDefaultTicket ? 10000 : business.averageTicketCents;
  const estimatedSpendCents =
    recordedSpendCents > 0
      ? recordedSpendCents
      : customer.totalVisits * effectiveAvgTicketCents;

  const birthdayLabel =
    customer.birthdayMonth && customer.birthdayDay
      ? `${MONTH_NAMES[customer.birthdayMonth - 1] ?? ''} ${customer.birthdayDay}`
      : 'Not given';

  const walletLocation = primaryCard?.appleWalletRegisteredDevices?.length
    ? 'Apple Wallet'
    : primaryCard?.googleWalletObjectId
      ? 'Google Wallet'
      : 'Their browser only';

  return (
    <div className="mx-auto max-w-[1280px] space-y-4 pb-8">
      {/* Dark Hero Customer Banner with Seal Emblem */}
      <section className="relative overflow-hidden rounded-[24px] bg-[#111111] text-white lg:rounded-[30px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-30px] top-[10px] h-[120px] w-[120px] rotate-[-8deg] lg:right-[3%] lg:top-[-12%] lg:h-[260px] lg:w-[260px]"
        >
          <svg viewBox="0 0 100 100" className="h-full w-full">
            <circle cx="50" cy="50" r="46" fill="#B8F000" />
            <circle cx="50" cy="50" r="39" fill="none" stroke="#111111" strokeWidth="2.5" />
            <g transform="translate(32, 32) scale(1.5)">
              <path
                d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
                fill="none"
                stroke="#111111"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </g>
          </svg>
        </div>

        <div className="relative flex min-h-[144px] flex-col items-start justify-between gap-4 p-5 pt-3 pr-[104px] lg:min-h-[200px] lg:p-8 lg:pt-5 lg:pr-[320px]">
          <Link
            to="/dashboard/customers"
            className="-ml-1.5 inline-flex h-10 items-center gap-1 rounded-[10px] pr-3 text-[15px] font-medium text-white/75 transition-colors hover:text-white"
          >
            <ChevronLeft className="h-5 w-5" />
            Customers
          </Link>
          <div className="min-w-0 max-w-full">
            <h1 className="font-display break-words text-[42px] font-extrabold leading-[0.98] tracking-tight lg:text-[68px]">
              {customer.firstName}
            </h1>
            <p className="mt-2 max-w-2xl text-[15px] leading-snug text-white/75 lg:text-[17px]">
              {formatLastSeenSubtitle(
                customer.totalVisits,
                customer.averageVisitIntervalDays,
                customer.lastVisitAt,
                customer.createdAt,
              )}
            </p>
          </div>
        </div>
      </section>

      {toast && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
            toast.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-rose-300 bg-rose-50 text-rose-900'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Main 2-Column Customer Workspace */}
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        {/* Left Sticky Column: Card Visual + Quick Stamp Buttons */}
        <div className="space-y-4 lg:sticky lg:top-6">
          {primaryCard ? (
            <>
              <section
                aria-label="Their card"
                className="overflow-hidden rounded-[24px] bg-[#E8F1E4] text-[#1A1A1A] shadow-sm ring-1 ring-black/5"
              >
                <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
                  <div className="min-w-0">
                    <div
                      className="text-[11px] font-semibold uppercase tracking-[0.08em]"
                      style={{ color: stampAccent }}
                    >
                      {primaryCard.cardType.replace(/_/g, ' ')}
                    </div>
                    <div className="font-display mt-0.5 truncate text-[34px] font-extrabold leading-none">
                      {(primaryCard.cardType === 'stamp' || primaryCard.cardType === 'spin_to_win') &&
                        `${currentStamps}/${totalStamps}`}
                      {primaryCard.cardType === 'points' && `${primaryCard.pointsBalance} pts`}
                      {primaryCard.cardType === 'prepaid' &&
                        formatCurrency(primaryCard.prepaidBalanceCents)}
                      {primaryCard.cardType === 'membership' &&
                        `${primaryCard.membershipVisitsRemaining} left`}
                      {primaryCard.cardType === 'visit_pack' &&
                        `${primaryCard.visitPackRemaining} left`}
                      {(primaryCard.cardType === 'levels' || primaryCard.cardType === 'coupon') &&
                        (primaryCard.currentTierName || primaryCard.status)}
                    </div>
                  </div>
                  <span className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-black/8 px-3 py-1.5 text-[13px] font-semibold text-[#1A1A1A]">
                    {primaryCard.cardType === 'stamp'
                      ? rewardReady
                        ? 'Reward ready!'
                        : `${remainingStamps} to go`
                      : primaryCard.cardType === 'spin_to_win'
                        ? spinReady
                          ? 'Spin ready!'
                          : `${remainingStamps} to spin`
                        : primaryCard.status}
                  </span>
                </div>

                {primaryCard.cardType === 'stamp' || primaryCard.cardType === 'spin_to_win' ? (
                  <StampStripVisual
                    totalStamps={totalStamps}
                    currentStamps={currentStamps}
                    accentColor={stampAccent}
                    finalSlotIcon={primaryCard.cardType === 'spin_to_win' ? 'wheel' : 'gift'}
                  />
                ) : primaryCard.cardType === 'points' && program?.pointsConfig?.thresholds?.length ? (
                  <div className="space-y-2 border-y border-black/10 bg-white/70 px-5 py-4">
                    {program.pointsConfig.thresholds.map((t) => {
                      const canRedeem = primaryCard.pointsBalance >= t.pointsRequired;
                      return (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-black/10 bg-white px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold">{t.rewardName}</p>
                            <p className="text-[#5F5F59]">{t.pointsRequired} pts</p>
                          </div>
                          <button
                            type="button"
                            disabled={!canRedeem || busy}
                            onClick={() => void redeemPointsThreshold(t.id, t.rewardName)}
                            className="shrink-0 rounded-full bg-[#111111] px-3 py-1 text-[11px] font-bold text-white disabled:opacity-35"
                          >
                            Redeem
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="border-y border-black/10 bg-white/60 px-5 py-5 text-sm text-[#1A1A1A]">
                    <p>
                      Program: <strong>{program?.name ?? primaryCard.cardType}</strong>
                    </p>
                    {primaryCard.cardType === 'membership' && program?.membershipConfig && (
                      <p className="mt-1 text-xs text-[#5F5F59]">
                        {program.membershipConfig.planLabel} · {program.membershipConfig.cadence}
                      </p>
                    )}
                    {primaryCard.cardType === 'visit_pack' && program?.visitPackConfig && (
                      <p className="mt-1 text-xs text-[#5F5F59]">
                        {program.visitPackConfig.packName} ·{' '}
                        {primaryCard.visitPackRemaining}/{program.visitPackConfig.packSize} left
                      </p>
                    )}
                    {primaryCard.cardType === 'coupon' && program?.couponConfig && (
                      <p className="mt-1 text-xs text-[#5F5F59]">
                        {program.couponConfig.couponTitle} ·{' '}
                        {primaryCard.couponRedeemedAt ? 'Already redeemed' : 'Ready to redeem'}
                      </p>
                    )}
                  </div>
                )}

                <div className="px-5 pt-3 pb-4">
                  <div
                    className="text-[11px] font-semibold uppercase tracking-[0.08em]"
                    style={{ color: stampAccent }}
                  >
                    {primaryCard.cardType === 'spin_to_win'
                      ? 'Wheel'
                      : primaryCard.cardType === 'coupon'
                        ? 'Offer'
                        : 'Reward'}
                  </div>
                  <div className="mt-0.5 truncate text-[15px] font-medium">
                    {primaryCard.cardType === 'spin_to_win'
                      ? `${program?.spinToWinConfig?.prizes?.length ?? 0} configurable prizes`
                      : primaryCard.cardType === 'coupon'
                        ? program?.couponConfig?.couponTitle ?? rewardName
                        : primaryCard.cardType === 'levels'
                          ? program?.levelsConfig?.tiers?.find((t) => t.name === primaryCard.currentTierName)?.benefit ?? rewardName
                          : primaryCard.cardType === 'points'
                            ? program?.pointsConfig?.thresholds?.[0]?.rewardName ?? rewardName
                            : rewardName}
                  </div>
                </div>
              </section>

              {/* Lime Quick Action Bar (Card-Type Aware) */}
              <section className="space-y-2.5 rounded-[24px] bg-[#B8F000] p-4 lg:p-5">
                {primaryCard.cardType === 'prepaid' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void topUpPrepaid()}
                      className="inline-flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-base font-bold text-white transition hover:bg-[#222222] active:scale-[0.98] disabled:opacity-50 lg:h-[68px]"
                    >
                      <Wallet className="h-5 w-5" />
                      Top up ₹100
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void giveStamps(1)}
                      className="inline-flex h-14 items-center justify-center rounded-full border border-[#E3E3DD] bg-white px-5 text-base font-bold text-[#111111] transition active:scale-[0.98] disabled:opacity-50 lg:h-[68px]"
                    >
                      Record visit
                    </button>
                  </div>
                ) : primaryCard.cardType === 'spin_to_win' ? (
                  <div className="space-y-2.5">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void giveStamps(1)}
                        className="inline-flex h-14 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#111111] px-4 text-[18px] font-bold text-white transition hover:bg-[#242424] active:scale-[0.98] disabled:opacity-50 lg:h-[68px]"
                      >
                        <Stamp className="h-5 w-5" />
                        Give a stamp
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void giveStamps(2)}
                        aria-label="Give 2 stamps"
                        className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[18px] font-bold text-[#111111] transition hover:border-black/30 disabled:opacity-50 lg:h-[68px] lg:w-16"
                      >
                        +2
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void giveStamps(3)}
                        aria-label="Give 3 stamps"
                        className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[18px] font-bold text-[#111111] transition hover:border-black/30 disabled:opacity-50 lg:h-[68px] lg:w-16"
                      >
                        +3
                      </button>
                    </div>
                    {spinReady ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setOwnerWonPrize(null);
                          setSpinModalOpen(true);
                        }}
                        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-bold text-[#111111] shadow-xs transition hover:bg-[#F1F1ED] disabled:opacity-50"
                      >
                        <Sparkles className="h-4 w-4 text-amber-600" />
                        Spin the Wheel &amp; Restart Card
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void grantBonusSpin()}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-black/15 bg-white/85 px-4 text-xs font-bold text-[#111111] transition hover:bg-white disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Unlock Bonus Spin Now
                      </button>
                    )}
                  </div>
                ) : primaryCard.cardType === 'visit_pack' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy || primaryCard.visitPackRemaining < 1}
                      onClick={() => void giveStamps(1)}
                      className="inline-flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-[#111111] px-4 text-base font-bold text-white transition hover:bg-[#242424] disabled:opacity-50"
                    >
                      Use 1 visit
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void reloadVisitPack()}
                      className="inline-flex h-14 items-center justify-center rounded-full border border-black/15 bg-white px-5 text-sm font-bold text-[#111111] transition hover:border-black/40 disabled:opacity-50"
                    >
                      Reload pack
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={
                          busy ||
                          (primaryCard.cardType === 'coupon' && Boolean(primaryCard.couponRedeemedAt)) ||
                          (primaryCard.cardType === 'membership' && primaryCard.membershipVisitsRemaining < 1)
                        }
                        onClick={() => void giveStamps(1)}
                        className="inline-flex h-14 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#111111] px-4 text-[18px] font-bold text-white transition hover:bg-[#242424] active:scale-[0.98] disabled:opacity-50 lg:h-[72px] lg:text-[20px]"
                      >
                        <Stamp className="h-5 w-5" />
                        {primaryCard.cardType === 'points'
                          ? 'Award points'
                          : primaryCard.cardType === 'membership'
                            ? 'Check in (-1 visit)'
                            : primaryCard.cardType === 'coupon'
                              ? primaryCard.couponRedeemedAt
                                ? 'Coupon redeemed'
                                : 'Redeem coupon'
                              : primaryCard.cardType === 'levels'
                                ? 'Record visit'
                                : 'Give a stamp'}
                      </button>
                      {primaryCard.cardType === 'stamp' && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void giveStamps(2)}
                            aria-label="Give 2 stamps"
                            className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[18px] font-bold text-[#111111] transition hover:border-black/30 active:scale-[0.98] disabled:opacity-50 lg:h-[72px] lg:w-16"
                          >
                            +2
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void giveStamps(3)}
                            aria-label="Give 3 stamps"
                            className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[18px] font-bold text-[#111111] transition hover:border-black/30 active:scale-[0.98] disabled:opacity-50 lg:h-[72px] lg:w-16"
                          >
                            +3
                          </button>
                        </>
                      )}
                    </div>

                    {rewardReady && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void redeemReward()}
                        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-bold text-[#111111] shadow-xs transition hover:bg-[#F1F1ED] disabled:opacity-50"
                      >
                        <Gift className="h-4 w-4 text-emerald-700" />
                        Redeem reward & reset card
                      </button>
                    )}
                  </>
                )}
              </section>
            </>
          ) : (
            <div className="rounded-[24px] border border-[#E3E3DD] bg-white p-6 text-sm text-[#5F5F59]">
              This customer has no active loyalty card.
            </div>
          )}
        </div>

        {/* Right Column: 3 KPI Tiles + Timeline + Customer Details Table */}
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4">
            <div className="flex min-h-[116px] flex-col-reverse justify-between rounded-[24px] border border-[#E3E3DD] bg-white p-5 lg:min-h-[175px] lg:rounded-[30px] lg:p-7">
              <dt className="text-[15px] font-semibold leading-tight text-[#111111]">Visits</dt>
              <dd className="font-display truncate text-[48px] font-extrabold leading-[0.9] tabular-nums lg:text-[76px]">
                {customer.totalVisits}
              </dd>
            </div>

            <div className="flex min-h-[116px] flex-col-reverse justify-between rounded-[24px] bg-[#C5EBCF] p-5 lg:min-h-[175px] lg:rounded-[30px] lg:p-7">
              <dt className="text-[15px] font-semibold leading-tight text-[#111111]">
                Rewards used
              </dt>
              <dd className="font-display truncate text-[48px] font-extrabold leading-[0.9] tabular-nums lg:text-[76px]">
                {redemptions.length}
              </dd>
            </div>

            <div className="col-span-2 flex min-h-[116px] flex-col-reverse justify-between rounded-[24px] bg-[#111111] p-5 text-white sm:col-span-1 lg:min-h-[175px] lg:rounded-[30px] lg:p-7">
              <dt className="text-[15px] font-semibold leading-tight text-white">
                Spent with you
              </dt>
              <dd className="font-display truncate text-[48px] font-extrabold leading-[0.9] tabular-nums lg:text-[76px]">
                {formatCurrency(estimatedSpendCents)}
              </dd>
            </div>
          </dl>

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            {/* What happened Timeline */}
            <section className="overflow-hidden rounded-[24px] border border-[#E3E3DD] bg-white">
              <h2 className="px-5 pt-5 text-[20px] font-bold tracking-[-0.02em] lg:px-7 lg:pt-6">
                What happened
              </h2>
              <ol className="px-5 pt-2 pb-3 lg:px-7">
                {timelineEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-baseline justify-between gap-4 border-t border-[#E3E3DD] py-3 first:border-t-0"
                  >
                    <span className="min-w-0 text-[15px] leading-snug">
                      {ev.kind === 'reward' ? (
                        <span className="rounded-[6px] bg-[#B8F000] px-1.5 py-0.5 font-bold text-[#111111]">
                          {ev.label}
                        </span>
                      ) : (
                        <span className={ev.kind === 'filled' ? 'font-semibold' : ''}>
                          {ev.label}
                        </span>
                      )}
                      {ev.actor && <span className="text-[#5F5F59]"> by {ev.actor}</span>}
                    </span>
                    <time
                      dateTime={ev.timestamp}
                      className="shrink-0 whitespace-nowrap text-[14px] text-[#5F5F59]"
                    >
                      {formatRelativeTime(ev.timestamp)}
                    </time>
                  </li>
                ))}
              </ol>
            </section>

            {/* Key-Value Customer Details & Delete */}
            <div className="space-y-2.5">
              <section className="overflow-hidden rounded-[24px] border border-[#E3E3DD] bg-white">
                <dl className="px-5 py-2 lg:px-7 lg:py-3">
                  <div className="flex items-baseline justify-between gap-4 border-t border-[#E3E3DD] py-3 text-[15px] first:border-t-0">
                    <dt className="shrink-0 text-[#5F5F59]">Joined</dt>
                    <dd className="min-w-0 truncate text-right font-medium">
                      {new Date(customer.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-t border-[#E3E3DD] py-3 text-[15px]">
                    <dt className="shrink-0 text-[#5F5F59]">Birthday</dt>
                    <dd className="min-w-0 truncate text-right font-medium">{birthdayLabel}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-t border-[#E3E3DD] py-3 text-[15px]">
                    <dt className="shrink-0 text-[#5F5F59]">WhatsApp</dt>
                    <dd className="min-w-0 truncate text-right font-medium">
                      {customer.whatsapp || 'Not given'}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-t border-[#E3E3DD] py-3 text-[15px]">
                    <dt className="shrink-0 text-[#5F5F59]">Email</dt>
                    <dd className="min-w-0 truncate text-right font-medium">
                      {customer.email || 'Not given'}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-t border-[#E3E3DD] py-3 text-[15px]">
                    <dt className="shrink-0 text-[#5F5F59]">Card is in</dt>
                    <dd className="min-w-0 truncate text-right font-medium">{walletLocation}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-t border-[#E3E3DD] py-3 text-[15px]">
                    <dt className="shrink-0 text-[#5F5F59]">Card number</dt>
                    <dd className="min-w-0 truncate text-right font-mono font-medium">
                      {primaryCard?.serialNumber || '—'}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-t border-[#E3E3DD] py-3 text-[15px]">
                    <dt className="shrink-0 text-[#5F5F59]">Referral code</dt>
                    <dd className="min-w-0 truncate text-right font-mono font-medium">
                      {customer.referralCode || '—'}
                    </dd>
                  </div>
                </dl>
              </section>

              {primaryCard && (
                <div className="px-5 lg:px-7">
                  {confirmDelete ? (
                    <div className="flex flex-wrap items-center gap-3 py-1 text-sm">
                      <span className="text-rose-700 font-medium">Delete this card?</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void deleteThisCard()}
                        className="font-bold text-rose-700 underline underline-offset-4"
                      >
                        Yes, delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="text-[#5F5F59] underline underline-offset-4"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="h-11 text-[15px] font-semibold text-rose-600 underline underline-offset-4 hover:text-rose-700"
                    >
                      Delete this card
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Remove Stamp + Internal Notes */}
          <div className="grid gap-4 lg:grid-cols-2">
            {primaryCard && (primaryCard.cardType === 'stamp' || primaryCard.cardType === 'spin_to_win') ? (
              <section className="rounded-[24px] border border-[#E3E3DD] bg-white p-5">
                <h2 className="text-base font-bold">Remove Stamp</h2>
                <p className="mt-0.5 text-xs text-[#5F5F59]">
                  {currentStamps > 0
                    ? 'Remove stamps from this card with a short note (min 3 characters).'
                    : 'This card currently has 0 stamps to remove.'}
                </p>
                <form onSubmit={submitRemoveStamp} className="mt-3 space-y-2.5">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3].map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={busy || currentStamps < n}
                          onClick={() => setRemoveCount(n)}
                          className={`h-10 w-10 shrink-0 rounded-xl border text-xs font-bold transition disabled:opacity-40 ${
                            removeCount === n
                              ? 'border-[#111111] bg-[#111111] text-white'
                              : 'border-[#E3E3DD] bg-[#F4F3EE] text-[#111111]'
                          }`}
                        >
                          -{n}
                        </button>
                      ))}
                      <input
                        type="number"
                        aria-label="Stamps to remove"
                        min={1}
                        max={Math.max(1, Math.min(20, currentStamps))}
                        disabled={busy || currentStamps <= 0}
                        value={removeCount}
                        onChange={(e) => setRemoveCount(Number(e.target.value))}
                        className="h-10 w-16 rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] px-2.5 text-center text-xs font-bold disabled:opacity-40"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      minLength={3}
                      disabled={busy || currentStamps <= 0}
                      placeholder="Note (min 3 characters, e.g. Wrong scan)…"
                      value={removeReason}
                      onChange={(e) => setRemoveReason(e.target.value)}
                      className="h-10 flex-1 rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] px-3 text-xs disabled:opacity-40"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={busy || currentStamps <= 0 || removeReason.trim().length <= 2}
                      className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-45"
                    >
                      Remove {Math.max(1, removeCount)} {removeCount === 1 ? 'Stamp' : 'Stamps'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleSuspend()}
                      className="rounded-xl border border-[#E3E3DD] px-4 py-2 text-xs font-bold text-[#111111]"
                    >
                      {customer.status === 'suspended' ? 'Reactivate Account' : 'Suspend Account'}
                    </button>
                  </div>
                </form>
              </section>
            ) : (
              <section className="rounded-[24px] border border-[#E3E3DD] bg-white p-5">
                <h2 className="text-base font-bold">Account Controls</h2>
                <p className="mt-0.5 text-xs text-[#5F5F59]">
                  Suspend or reactivate this customer&apos;s loyalty access.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void toggleSuspend()}
                  className="mt-3 rounded-xl border border-[#E3E3DD] px-4 py-2 text-xs font-bold text-[#111111]"
                >
                  {customer.status === 'suspended' ? 'Reactivate Account' : 'Suspend Account'}
                </button>
              </section>
            )}

            <section className="rounded-[24px] border border-[#E3E3DD] bg-white p-5">
              <h2 className="text-base font-bold">Internal Notes & Event Attendance</h2>
              <textarea
                rows={2}
                placeholder="Staff-only notes about this customer…"
                value={notesDraft ?? customer.internalNotes ?? ''}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] p-2.5 text-xs"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveInternalNotes()}
                className="mt-2 rounded-xl bg-[#B8F000] px-4 py-1.5 text-xs font-bold text-[#111111]"
              >
                Save Note
              </button>

              {data.eventCheckins && data.eventCheckins.length > 0 && (
                <div className="mt-3 border-t border-[#E3E3DD] pt-2.5">
                  <p className="text-xs font-bold text-[#5F5F59]">Event Attendance</p>
                  <ul className="mt-1 space-y-1 text-xs">
                    {data.eventCheckins.map((ev) => (
                      <li key={ev._id} className="flex justify-between">
                        <span className="font-semibold text-[#111111]">
                          {ev.eventId?.name || 'Event Check-In'}
                        </span>
                        <span className="text-[#5F5F59]">{ev.rewardSummary}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
      <Modal
        open={spinModalOpen}
        onClose={() => {
          if (!isSpinning) setSpinModalOpen(false);
        }}
        title="Spin the Prize Wheel"
        description={`Spin for ${customer.firstName}. After spinning, their stamp card restarts automatically at 0/${totalStamps}.`}
      >
        <div className="flex flex-col items-center gap-4 py-2">
          <SpinWheel
            prizes={program?.spinToWinConfig?.prizes ?? []}
            rotationDeg={wheelRotation}
            isSpinning={isSpinning}
            size="lg"
          />

          {ownerWonPrize ? (
            <div className="w-full rounded-2xl border-2 border-[#111111] bg-[#B8F000] p-4 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-[#111111]/70">
                Prize Won!
              </p>
              <p className="font-display mt-1 text-2xl font-black text-[#111111]">
                {ownerWonPrize.label}
              </p>
              <p className="mt-1 font-mono text-xs font-bold text-[#111111]">
                Voucher Code: {ownerWonPrize.code}
              </p>
              <p className="mt-1.5 text-[11px] font-semibold text-[#111111]/75">
                Card restarted at 0/{totalStamps} stamps.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => setSpinModalOpen(false)}
              >
                Done
              </Button>
            </div>
          ) : (
            <Button
              variant="primary"
              className="w-full max-w-xs"
              disabled={
                isSpinning ||
                !spinReady ||
                (program?.spinToWinConfig?.prizes?.length ?? 0) < 2
              }
              onClick={() => void handleOwnerSpin()}
            >
              <Sparkles className="h-4 w-4" />
              {isSpinning ? 'Spinning…' : 'Spin Now'}
            </Button>
          )}
        </div>
      </Modal>
    </div>
  );
}
