import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Copy,
  RefreshCw,
  Share2,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Textarea } from '@/components/ui/Input';
import { LoyaltyCardPreview } from '@/components/loyalty/LoyaltyCardPreview';
import { AddToHomeScreenButton } from '@/components/loyalty/AddToHomeScreenButton';
import { SpinWheel } from '@/components/loyalty/SpinWheel';
import { GoogleWalletLogoMark } from '@/components/loyalty/GoogleWalletPassView';

// Keep Apple & Google Wallet integration code intact; flip to true once Google Wallet publishing access is approved.
const SHOW_WALLET_BUTTONS = false;
import { apiRequest } from '@/lib/api';
import type {
  CardType,
  CouponConfig,
  LevelsConfig,
  MembershipConfig,
  PointsConfig,
  PrepaidConfig,
  SpinToWinConfig,
  VisitPackConfig,
} from '@fourthvisit/shared';

interface InvitedFriend {
  id: string;
  firstName: string;
  status: string;
  hasVisited: boolean;
  totalVisits: number;
  joinedAt: string;
  qualifiedAt?: string;
}

interface PublicCardPayload {
  card: {
    _id: string;
    cardType: CardType;
    publicToken: string;
    serialNumber: string;
    status: string;
    currentStamps: number;
    spinCredits: number;
    visitsTowardSpin?: number;
    pointsBalance: number;
    currentTierId?: string;
    currentTierName?: string;
    prepaidBalanceCents: number;
    membershipVisitsRemaining: number;
    membershipPeriodEnd?: string;
    visitPackRemaining: number;
    visitPackExpiresAt?: string;
    couponRedeemedAt?: string;
    couponExpiresAt?: string;
  };
  business: {
    id: string;
    name: string;
    slug: string;
    googleReviewUrl?: string;
    googleReviewThresholdVisits: number;
  };
  program: {
    name: string;
    appearance: {
      shopName: string;
      primaryColor: string;
      secondaryColor: string;
      logoUrl?: string;
      heroImageUrl?: string;
      address?: string;
    };
    stampConfig?: { totalStamps: number; rewardName: string };
    spinToWinConfig?: SpinToWinConfig;
    pointsConfig?: PointsConfig;
    levelsConfig?: LevelsConfig;
    prepaidConfig?: PrepaidConfig;
    membershipConfig?: MembershipConfig;
    visitPackConfig?: VisitPackConfig;
    couponConfig?: CouponConfig;
  };
  customer: {
    firstName: string;
    referralCode: string;
    totalVisits: number;
  };
  referrals?: {
    totalJoined: number;
    visitedCount: number;
    pendingVisitCount: number;
    invitedFriends: InvitedFriend[];
  };
  history: {
    stamps: Array<{ _id: string; delta: number; type: string; note?: string; createdAt: string }>;
    points: Array<{ _id: string; delta: number; type: string; note?: string; createdAt: string }>;
    redemptions: Array<{
      _id: string;
      rewardTitle: string;
      redemptionCode: string;
      status: string;
      redeemedAt: string;
    }>;
  };
}

export function CustomerCardPage() {
  const { publicToken } = useParams();
  const [data, setData] = useState<PublicCardPayload | null>(null);
  const [dynamicQrToken, setDynamicQrToken] = useState<string>('');
  const [counterQrInput, setCounterQrInput] = useState('');
  const [walletStatus, setWalletStatus] = useState<string | null>(null);
  const [googleWalletData, setGoogleWalletData] = useState<{
    mode: 'production' | 'sandbox';
    saveUrl: string;
    note?: string;
  } | null>(null);
  const [spinMessage, setSpinMessage] = useState<string | null>(null);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [wonPrize, setWonPrize] = useState<{ label: string; code: string } | null>(null);
  const [checkinMessage, setCheckinMessage] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  const loadCard = useCallback(async () => {
    if (!publicToken) return;
    const res = await apiRequest<PublicCardPayload>(`/customers/public/card/${publicToken}`);
    setData(res);
  }, [publicToken]);

  const refreshDynamicQr = useCallback(async () => {
    if (!publicToken) return;
    try {
      const res = await apiRequest<{ token: string }>(`/qr/public/card-token/${publicToken}`, {
        method: 'POST',
      });
      setDynamicQrToken(res.token);
    } catch {
      // ignore if deleted
    }
  }, [publicToken]);

  useEffect(() => {
    void loadCard();
    void refreshDynamicQr();
    if (publicToken) {
      apiRequest<{ mode: 'production' | 'sandbox'; saveUrl: string; note?: string }>(
        `/wallet/google/${publicToken}`,
      )
        .then(setGoogleWalletData)
        .catch(() => {});
    }
  }, [loadCard, refreshDynamicQr, publicToken]);

  async function handleAppleWallet() {
    const res = await apiRequest<{ mode: string; note: string }>(`/wallet/apple/${publicToken}`);
    setWalletStatus(`Apple Wallet (${res.mode.toUpperCase()}): ${res.note}`);
  }

  async function handleGoogleWalletFallback() {
    const res =
      googleWalletData ||
      (await apiRequest<{ mode: 'production' | 'sandbox'; saveUrl: string; note?: string }>(
        `/wallet/google/${publicToken}`,
      ));
    setGoogleWalletData(res);
    if (res.mode === 'production') {
      window.location.href = res.saveUrl;
    } else {
      setWalletStatus(res.note || 'Google Wallet pass is currently in sandbox mode.');
    }
  }

  async function handleSpin() {
    if (isSpinning || !data) return;
    setSpinMessage(null);
    setWonPrize(null);
    try {
      const res = await apiRequest<{
        prize: { id: string; label: string };
        redemption: { redemptionCode: string };
      }>(`/loyalty-cards/public/${publicToken}/spin`, { method: 'POST' });

      const prizes = data.program.spinToWinConfig?.prizes ?? [];
      const winningIdx = Math.max(
        0,
        prizes.findIndex((p) => p.id === res.prize.id || p.label === res.prize.label),
      );
      const count = Math.max(2, prizes.length);
      const sliceAngle = 360 / count;
      const targetCenter = winningIdx * sliceAngle + sliceAngle / 2;
      // Rotate clockwise several full turns so target slice center stops cleanly under the top pointer
      const targetRemainder = (360 - targetCenter) % 360;
      const currentRemainder = ((wheelRotation % 360) + 360) % 360;
      const delta = ((targetRemainder - currentRemainder + 360) % 360) + 360 * 5;

      setIsSpinning(true);
      setWheelRotation((prev) => prev + delta);

      window.setTimeout(() => {
        setIsSpinning(false);
        setWonPrize({ label: res.prize.label, code: res.redemption.redemptionCode });
        setSpinMessage(
          `You won: ${res.prize.label} (Code: ${res.redemption.redemptionCode}). Your stamp card has restarted at 0/${data.program.spinToWinConfig?.visitsRequiredPerSpin ?? 1}!`,
        );
        void loadCard();
      }, 3650);
    } catch (err) {
      setIsSpinning(false);
      setSpinMessage(err instanceof Error ? err.message : 'Unable to spin');
    }
  }

  async function handleCounterTokenCheckin(e: React.FormEvent) {
    e.preventDefault();
    setCheckinMessage(null);
    try {
      await apiRequest('/visits/public/counter-checkin', {
        method: 'POST',
        body: JSON.stringify({
          qrToken: counterQrInput.trim(),
          cardPublicToken: publicToken,
        }),
      });
      setCounterQrInput('');
      setCheckinMessage('Visit recorded successfully!');
      await loadCard();
    } catch (err) {
      setCheckinMessage(err instanceof Error ? err.message : 'Check-in failed');
    }
  }

  async function handleFeedback(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiRequest<{ googleReviewUrl: string | null; message: string }>(
      `/feedback/public/${publicToken}`,
      {
        method: 'POST',
        body: JSON.stringify({ rating, comment: feedbackText }),
      },
    );
    setFeedbackNotice(res.message);
    if (res.googleReviewUrl) {
      window.open(res.googleReviewUrl, '_blank', 'noopener');
    }
  }

  async function handleDeleteRequest() {
    await apiRequest(`/customers/public/card/${publicToken}/delete-request`, { method: 'POST' });
    setDeleted(true);
  }

  if (deleted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] p-6 text-center text-[#111111]">
        <Card className="max-w-md p-8">
          <h1 className="font-display text-xl font-bold">Card Deleted</h1>
          <p className="mt-2 text-sm text-[#5F5F59]">
            Your loyalty card has been removed and your deletion request has been recorded.
          </p>
        </Card>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] text-[#5F5F59]">
        Loading your customer dashboard…
      </div>
    );
  }

  const referralUrl = `${window.location.origin}/join/${data.business.slug}?ref=${data.customer.referralCode}`;
  const totalStampsTarget = data.program.stampConfig?.totalStamps ?? 8;
  const stampsRemaining = Math.max(0, totalStampsTarget - data.card.currentStamps);
  const spinPrizes = data.program.spinToWinConfig?.prizes ?? [];
  const visitsPerSpin = Math.max(1, data.program.spinToWinConfig?.visitsRequiredPerSpin ?? 1);
  const visitsTowardSpin = data.card.visitsTowardSpin ?? 0;
  const spinStampsRemaining = Math.max(0, visitsPerSpin - data.card.currentStamps);
  const spinReady = data.card.spinCredits > 0 || data.card.currentStamps >= visitsPerSpin;
  const statusPillText =
    data.card.cardType === 'stamp'
      ? stampsRemaining === 0
        ? 'Reward ready!'
        : `${stampsRemaining} stamps to reward`
      : data.card.cardType === 'spin_to_win'
        ? spinReady
          ? 'Spin ready!'
          : `${spinStampsRemaining} stamp${spinStampsRemaining === 1 ? '' : 's'} to spin`
        : data.card.cardType === 'points'
          ? `${data.card.pointsBalance.toLocaleString('en-IN')} pts`
          : data.card.cardType === 'levels'
            ? data.card.currentTierName || 'Member'
            : data.card.cardType === 'prepaid'
              ? `₹${(data.card.prepaidBalanceCents / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })} balance`
              : data.card.cardType === 'membership'
                ? `${data.card.membershipVisitsRemaining}/${data.program.membershipConfig?.allowanceVisits ?? 8} left`
                : data.card.cardType === 'visit_pack'
                  ? `${data.card.visitPackRemaining}/${data.program.visitPackConfig?.packSize ?? 10} left`
                  : data.card.couponRedeemedAt
                    ? 'Coupon used'
                    : 'Coupon ready';
  const referrals = data.referrals ?? {
    totalJoined: 0,
    visitedCount: 0,
    pendingVisitCount: 0,
    invitedFriends: [],
  };

  return (
    <div
      className="mk-root min-h-screen text-[#111111]"
      style={{
        background: 'linear-gradient(180deg, #E8F1E4 0px, #E8F1E4 260px, #F8F7F4 260px, #F8F7F4 100%)',
      }}
    >
      <div className="mx-auto max-w-5xl space-y-5 px-3.5 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:space-y-8 sm:px-6 sm:py-10">
        {/* Centered Welcome Hero matching Customer Card Reference */}
        <div className="text-center">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#111111] sm:text-4xl">
            You&apos;re in, {data.customer.firstName}!
          </h1>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#5F5F59] sm:text-base">
            Now add your card to your phone, or show this QR code at the counter.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2 sm:mt-4 sm:gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B8F000] px-3.5 py-1 text-xs font-bold text-[#111111]">
              {data.customer.totalVisits} {data.customer.totalVisits === 1 ? 'visit' : 'visits'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white/80 px-3.5 py-1 text-xs font-semibold text-[#111111]">
              {statusPillText}
            </span>
          </div>
        </div>

        <div className="grid items-start gap-5 sm:gap-8 lg:grid-cols-12">
          {/* Left Column: Customer's Unique Loyalty Pass & Scannable QR */}
          <div className="min-w-0 space-y-4 lg:col-span-5">
            <LoyaltyCardPreview
              cardType={data.card.cardType}
              shopName={data.program.appearance.shopName}
              primaryColor={data.program.appearance.primaryColor}
              secondaryColor={data.program.appearance.secondaryColor}
              logoUrl={data.program.appearance.logoUrl}
              heroImageUrl={data.program.appearance.heroImageUrl}
              rewardName={data.program.stampConfig?.rewardName}
              totalStamps={totalStampsTarget}
              currentStamps={data.card.currentStamps}
              pointsBalance={data.card.pointsBalance}
              tierName={data.card.currentTierName}
              prepaidBalanceCents={data.card.prepaidBalanceCents}
              membershipRemaining={data.card.membershipVisitsRemaining}
              membershipTotal={data.program.membershipConfig?.allowanceVisits}
              visitPackRemaining={data.card.visitPackRemaining}
              visitPackTotal={data.program.visitPackConfig?.packSize}
              couponTitle={data.program.couponConfig?.couponTitle}
              spinSpinsAvailable={data.card.spinCredits}
              spinPrizes={spinPrizes}
              visitsRequiredPerSpin={visitsPerSpin}
              visitsTowardSpin={visitsTowardSpin}
              levelTiers={data.program.levelsConfig?.tiers}
              topUpBonusPercent={data.program.prepaidConfig?.topUpBonusPercent}
              membershipPlanLabel={data.program.membershipConfig?.planLabel}
              visitPackName={data.program.visitPackConfig?.packName}
              customerName={data.customer.firstName}
              address={data.program.appearance.address}
              qrValue={`FV_CARD:${data.card.publicToken}`}
              passCode={data.card.serialNumber}
            />

            <div className="rounded-xl border border-[#E3E3DD] bg-white p-3 text-center text-xs text-[#5F5F59]">
              <p className="font-semibold text-[#111111]">Your Unique Pass Code</p>
              <p className="mt-0.5 break-all font-mono text-[11px]">{data.card.publicToken}</p>
              {dynamicQrToken && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={() => void refreshDynamicQr()}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh Security Token
                </Button>
              )}
            </div>
          </div>

          {/* Right Column: Customer Referral Dashboard + Wallet + Check-in */}
          <div className="min-w-0 space-y-5 lg:col-span-7">
            {/* Referral Stats Dashboard */}
            <Card className="space-y-4 p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-[#111111]" />
                  <h2 className="text-base font-bold sm:text-lg">Your Referral Dashboard</h2>
                </div>
                <Badge variant="primary">Code: {data.customer.referralCode}</Badge>
              </div>

              <p className="text-xs text-[#5F5F59]">
                Share your invite link. When a friend joins and completes their first visit, you
                both earn a bonus!
              </p>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
                <div className="col-span-2 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-3 text-center sm:col-span-1 sm:p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F5F59]">
                    Joined Link
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-[#111111]">
                    {referrals.totalJoined}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center sm:p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Visited
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-800">
                    {referrals.visitedCount}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center sm:p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Should Visit
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-800">
                    {referrals.pendingVisitCount}
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-2.5 text-xs sm:flex sm:items-center sm:gap-2 sm:space-y-0 sm:px-3 sm:py-2">
                <span className="block min-w-0 flex-1 truncate rounded-lg bg-white/80 px-2.5 py-2 font-mono text-[11px] text-[#111111] sm:bg-transparent sm:p-0 sm:text-xs">
                  {referralUrl}
                </span>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    className={
                      typeof navigator !== 'undefined' && 'share' in navigator
                        ? 'w-full sm:w-auto'
                        : 'col-span-2 w-full sm:w-auto'
                    }
                    onClick={() => {
                      void navigator.clipboard.writeText(referralUrl);
                      setCopiedRef(true);
                      setTimeout(() => setCopiedRef(false), 2000);
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedRef ? 'Copied!' : 'Copy Link'}
                  </Button>
                  {typeof navigator !== 'undefined' && 'share' in navigator && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="w-full sm:w-auto"
                      onClick={() => {
                        void navigator
                          .share({
                            title: `Join ${data.business.name}`,
                            text: `Join ${data.business.name} with my invite link and earn a bonus!`,
                            url: referralUrl,
                          })
                          .catch(() => {});
                      }}
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </Button>
                  )}
                </div>
              </div>

              {/* Friend breakdown */}
              <div className="space-y-2 border-t border-[#E3E3DD] pt-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#5F5F59]">
                  Friends Invited ({referrals.totalJoined})
                </p>
                {referrals.invitedFriends.length === 0 ? (
                  <p className="text-xs text-[#5F5F59]">
                    No friends have joined through your link yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {referrals.invitedFriends.map((friend) => (
                      <div
                        key={friend.id}
                        className="flex items-center justify-between rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-[#111111]">{friend.firstName}</span>
                          <span className="ml-2 text-[#5F5F59]">
                            Joined {new Date(friend.joinedAt).toLocaleDateString()}
                          </span>
                        </div>
                        {friend.hasVisited ? (
                          <Badge variant="success">
                            <CheckCircle2 className="h-3 w-3" />
                            Visited ({friend.totalVisits})
                          </Badge>
                        ) : (
                          <Badge variant="warning">
                            <Clock className="h-3 w-3" />
                            Should visit
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>

            <Card className="space-y-3 p-5">
              {SHOW_WALLET_BUTTONS ? (
                <>
                  <h2 className="font-semibold">Add to Phone Wallet</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => void handleAppleWallet()}
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-semibold text-white transition hover:bg-[#222222]"
                    >
                      <Smartphone className="h-4 w-4" />
                      Add to Apple Wallet
                    </button>
                    {googleWalletData?.mode === 'production' && googleWalletData.saveUrl ? (
                      <a
                        href={googleWalletData.saveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-12 items-center justify-center gap-2.5 rounded-full border border-[#3C4043] bg-[#1F1F1F] px-5 text-sm font-semibold text-white transition hover:bg-[#2C2C2E]"
                      >
                        <GoogleWalletLogoMark className="h-5 w-5" />
                        <span>Add to Google Wallet</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleGoogleWalletFallback()}
                        className="inline-flex h-12 items-center justify-center gap-2.5 rounded-full border border-[#3C4043] bg-[#1F1F1F] px-5 text-sm font-semibold text-white transition hover:bg-[#2C2C2E]"
                      >
                        <GoogleWalletLogoMark className="h-5 w-5" />
                        <span>Add to Google Wallet</span>
                      </button>
                    )}
                  </div>
                  {walletStatus && (
                    <p className="rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-3 text-xs text-[#5F5F59]">
                      {walletStatus}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <h2 className="font-semibold">Save Card to Your Phone</h2>
                  <p className="text-xs text-[#5F5F59]">
                    Pin your {data.business.name} loyalty card directly to your home screen for
                    one-tap access at the counter — no app required.
                  </p>
                  <AddToHomeScreenButton
                    businessName={data.business.name}
                    publicToken={data.card.publicToken}
                    themeColor={data.program.appearance.primaryColor || '#111111'}
                  />
                </>
              )}
            </Card>

            {data.card.cardType === 'spin_to_win' && (
              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold sm:text-lg">Spin the Prize Wheel</h2>
                    <p className="text-xs text-[#5F5F59]">
                      Collect {visitsPerSpin} stamp{visitsPerSpin === 1 ? '' : 's'} to spin. After
                      spinning, your card restarts automatically.
                    </p>
                  </div>
                  <Badge variant={spinReady ? 'success' : 'primary'}>
                    {spinReady
                      ? 'Spin Ready!'
                      : `${Math.min(data.card.currentStamps, visitsPerSpin)}/${visitsPerSpin} Stamps`}
                  </Badge>
                </div>

                <div className="space-y-1.5 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-3">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Stamp progress to spin</span>
                    <span>
                      {Math.min(data.card.currentStamps, visitsPerSpin)} / {visitsPerSpin} stamps
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white">
                    <div
                      className="h-full rounded-full bg-[#B8F000] transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((data.card.currentStamps / visitsPerSpin) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-col items-center gap-4 py-2">
                  <SpinWheel
                    prizes={spinPrizes}
                    rotationDeg={wheelRotation}
                    isSpinning={isSpinning}
                    size="lg"
                  />

                  <Button
                    variant="primary"
                    className="w-full max-w-xs"
                    disabled={data.card.spinCredits < 1 || isSpinning || spinPrizes.length < 2}
                    onClick={() => void handleSpin()}
                  >
                    <Sparkles className="h-4 w-4" />
                    {isSpinning
                      ? 'Spinning…'
                      : data.card.spinCredits < 1
                        ? `Collect ${spinStampsRemaining} more stamp${spinStampsRemaining === 1 ? '' : 's'} to spin`
                        : 'Spin the Prize Wheel'}
                  </Button>
                </div>

                {wonPrize && (
                  <div className="rounded-2xl border-2 border-[#111111] bg-[#B8F000] p-4 text-center">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#111111]/70">
                      Congratulations! You won
                    </p>
                    <p className="font-display mt-1 text-2xl font-black text-[#111111]">
                      {wonPrize.label}
                    </p>
                    <p className="mt-1 font-mono text-xs font-bold text-[#111111]">
                      Show code at counter: {wonPrize.code}
                    </p>
                    <p className="mt-1.5 text-[11px] font-semibold text-[#111111]/75">
                      Your card has restarted at 0/{visitsPerSpin} stamps!
                    </p>
                  </div>
                )}

                {spinMessage && !wonPrize && (
                  <p className="rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-3 text-center text-xs font-medium text-[#111111]">
                    {spinMessage}
                  </p>
                )}

                {spinPrizes.length > 0 && (
                  <div className="space-y-1.5 border-t border-[#E3E3DD] pt-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F5F59]">
                      Prizes on this wheel ({spinPrizes.length})
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {spinPrizes.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center gap-2 rounded-lg border border-[#E3E3DD] bg-[#F1F1ED] px-2.5 py-1.5 text-xs"
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="min-w-0 flex-1 truncate font-medium">{p.label}</span>
                          {p.inventory !== null && (
                            <span className="shrink-0 text-[10px] text-[#5F5F59]">
                              {p.inventory === 0 ? 'Out' : `${p.inventory} left`}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            )}

            {data.card.cardType === 'points' && data.program.pointsConfig && (
              <Card className="space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">Points Rewards</h2>
                  <Badge variant="primary">{data.card.pointsBalance} pts</Badge>
                </div>
                <p className="text-xs text-[#5F5F59]">
                  Earn {data.program.pointsConfig.pointsPerVisit} pts per visit +{' '}
                  {data.program.pointsConfig.pointsPerDollar} pts per ₹1 spent.
                </p>
                <div className="space-y-2">
                  {[...data.program.pointsConfig.thresholds]
                    .sort((a, b) => a.pointsRequired - b.pointsRequired)
                    .map((t) => {
                      const pct = Math.min(
                        100,
                        Math.round((data.card.pointsBalance / Math.max(1, t.pointsRequired)) * 100),
                      );
                      const ready = data.card.pointsBalance >= t.pointsRequired;
                      return (
                        <div
                          key={t.id}
                          className="space-y-1.5 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-3"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#111111]">{t.rewardName}</span>
                            <Badge variant={ready ? 'success' : 'default'}>
                              {ready ? 'Unlocked!' : `${t.pointsRequired} pts`}
                            </Badge>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white">
                            <div
                              className="h-full rounded-full bg-[#B8F000]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              </Card>
            )}

            {data.card.cardType === 'levels' && data.program.levelsConfig && (
              <Card className="space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">VIP Levels & Perks</h2>
                  <Badge variant="primary">{data.card.currentTierName || 'Member'}</Badge>
                </div>
                <div className="space-y-2">
                  {[...data.program.levelsConfig.tiers]
                    .sort((a, b) => a.minVisits - b.minVisits)
                    .map((tier) => {
                      const isCurrent = data.card.currentTierId === tier.id || data.card.currentTierName === tier.name;
                      const unlocked = data.customer.totalVisits >= tier.minVisits;
                      return (
                        <div
                          key={tier.id}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-xs ${
                            isCurrent
                              ? 'border-[#111111] bg-[#B8F000]/30'
                              : 'border-[#E3E3DD] bg-[#F1F1ED]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full"
                              style={{ backgroundColor: tier.color }}
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-[#111111]">{tier.name}</p>
                              <p className="truncate text-[#5F5F59]">{tier.benefit}</p>
                            </div>
                          </div>
                          <Badge variant={isCurrent ? 'success' : unlocked ? 'primary' : 'default'}>
                            {isCurrent ? 'Current' : `${tier.minVisits}+ visits`}
                          </Badge>
                        </div>
                      );
                    })}
                </div>
              </Card>
            )}

            {data.card.cardType === 'prepaid' && data.program.prepaidConfig && (
              <Card className="space-y-2 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">Prepaid Wallet Details</h2>
                  <Badge variant="success">
                    +{data.program.prepaidConfig.topUpBonusPercent}% bonus
                  </Badge>
                </div>
                <p className="text-xs text-[#5F5F59]">
                  Top up ₹{Math.round(data.program.prepaidConfig.minTopUpCents / 100)} or more at the
                  counter to receive an extra {data.program.prepaidConfig.topUpBonusPercent}% bonus
                  credit automatically.
                </p>
              </Card>
            )}

            {data.card.cardType === 'membership' && data.program.membershipConfig && (
              <Card className="space-y-2 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">{data.program.membershipConfig.planLabel}</h2>
                  <Badge variant="primary" className="capitalize">
                    {data.program.membershipConfig.cadence}
                  </Badge>
                </div>
                <p className="text-xs text-[#5F5F59]">
                  {data.card.membershipVisitsRemaining} of{' '}
                  {data.program.membershipConfig.allowanceVisits} visits left this period.
                  {data.card.membershipPeriodEnd
                    ? ` Renews ${new Date(data.card.membershipPeriodEnd).toLocaleDateString()}.`
                    : ''}
                </p>
              </Card>
            )}

            {data.card.cardType === 'visit_pack' && data.program.visitPackConfig && (
              <Card className="space-y-2 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">{data.program.visitPackConfig.packName}</h2>
                  <Badge variant="primary">
                    {data.card.visitPackRemaining}/{data.program.visitPackConfig.packSize} left
                  </Badge>
                </div>
                <p className="text-xs text-[#5F5F59]">
                  {data.card.visitPackExpiresAt
                    ? `Valid until ${new Date(data.card.visitPackExpiresAt).toLocaleDateString()}.`
                    : `Valid for ${data.program.visitPackConfig.validityDays} days.`}
                </p>
              </Card>
            )}

            {data.card.cardType === 'coupon' && data.program.couponConfig && (
              <Card className="space-y-2 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">{data.program.couponConfig.couponTitle}</h2>
                  <Badge variant={data.card.couponRedeemedAt ? 'danger' : 'success'}>
                    {data.card.couponRedeemedAt ? 'Redeemed' : 'Ready'}
                  </Badge>
                </div>
                <p className="text-xs text-[#5F5F59]">
                  {data.card.couponRedeemedAt
                    ? `Used on ${new Date(data.card.couponRedeemedAt).toLocaleDateString()}.`
                    : data.card.couponExpiresAt
                      ? `Valid until ${new Date(data.card.couponExpiresAt).toLocaleDateString()}. Show your QR at the counter to claim.`
                      : 'Show your QR at the counter to claim.'}
                </p>
              </Card>
            )}

            <Card className="space-y-3 p-4 sm:p-5">
              <h2 className="font-semibold">Self Check-In with Counter Code</h2>
              <form onSubmit={handleCounterTokenCheckin} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  required
                  minLength={4}
                  placeholder="Paste rotating counter token…"
                  value={counterQrInput}
                  onChange={(e) => setCounterQrInput(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit" variant="secondary" size="sm" className="h-11 w-full sm:h-auto sm:w-auto">
                  Check In
                </Button>
              </form>
              {checkinMessage && <p className="text-xs text-[#111111]">{checkinMessage}</p>}
            </Card>
          </div>
        </div>

        {data.customer.totalVisits >= data.business.googleReviewThresholdVisits && (
          <Card className="space-y-4 p-6">
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 text-amber-500" />
              <h3 className="font-semibold">How was your visit to {data.business.name}?</h3>
            </div>
            <form onSubmit={handleFeedback} className="space-y-3">
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className={`rounded-lg border px-3 py-1.5 text-sm ${
                      rating >= n
                        ? 'border-amber-400 bg-amber-100 text-amber-900'
                        : 'border-[#E3E3DD] text-[#5F5F59]'
                    }`}
                  >
                    {n} ★
                  </button>
                ))}
              </div>
              <Textarea
                rows={2}
                placeholder="Share a quick note (optional)…"
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
              />
              <Button type="submit" variant="primary" size="sm">
                Submit Feedback
              </Button>
              {feedbackNotice && <p className="text-xs text-emerald-700">{feedbackNotice}</p>}
            </form>
          </Card>
        )}

        <Card className="space-y-4 p-4 sm:p-6">
          <h3 className="font-semibold">Recent Card Activity</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-[#5F5F59]">Transactions</p>
              {[...data.history.stamps, ...data.history.points].length === 0 ? (
                <p className="text-xs text-[#5F5F59]">No transactions yet.</p>
              ) : (
                [...data.history.stamps, ...data.history.points].slice(0, 6).map((t) => (
                  <div
                    key={t._id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] px-3 py-2 text-xs"
                  >
                    <span className="min-w-0 break-words">{t.note || t.type}</span>
                    <span className={t.delta >= 0 ? 'shrink-0 font-bold text-emerald-700' : 'shrink-0 font-bold text-amber-700'}>
                      {t.delta >= 0 ? `+${t.delta}` : t.delta}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-[#5F5F59]">Rewards & Prizes</p>
              {data.history.redemptions.length === 0 ? (
                <p className="text-xs text-[#5F5F59]">No rewards redeemed yet.</p>
              ) : (
                data.history.redemptions.slice(0, 6).map((r) => (
                  <div
                    key={r._id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] px-3 py-2 text-xs"
                  >
                    <span className="min-w-0 break-words">{r.rewardTitle}</span>
                    <Badge variant="success" className="shrink-0">{r.redemptionCode}</Badge>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex justify-center border-t border-[#E3E3DD] pt-4 sm:justify-end">
            <Button variant="danger" size="sm" className="w-full sm:w-auto" onClick={() => void handleDeleteRequest()}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete My Loyalty Card
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
