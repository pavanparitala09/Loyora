import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Copy,
  Eye,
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
import { Modal } from '@/components/ui/Modal';
import { Input, Textarea } from '@/components/ui/Input';
import { LoyaltyCardPreview } from '@/components/loyalty/LoyaltyCardPreview';
import {
  GoogleWalletLogoMark,
  GoogleWalletPassView,
} from '@/components/loyalty/GoogleWalletPassView';
import { apiRequest } from '@/lib/api';
import type { CardType } from '@fourthvisit/shared';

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
    pointsBalance: number;
    currentTierName?: string;
    prepaidBalanceCents: number;
    membershipVisitsRemaining: number;
    visitPackRemaining: number;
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
    membershipConfig?: { allowanceVisits: number };
    visitPackConfig?: { packSize: number };
    couponConfig?: { couponTitle: string };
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
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [spinMessage, setSpinMessage] = useState<string | null>(null);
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
      setGoogleModalOpen(true);
      setWalletStatus(res.note || 'Google Wallet Sandbox Preview opened.');
    }
  }

  async function handleSpin() {
    setSpinMessage(null);
    try {
      const res = await apiRequest<{
        prize: { label: string };
        redemption: { redemptionCode: string };
      }>(`/loyalty-cards/public/${publicToken}/spin`, { method: 'POST' });
      setSpinMessage(`You won: ${res.prize.label} (Code: ${res.redemption.redemptionCode})`);
      await loadCard();
    } catch (err) {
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
        background: 'linear-gradient(180deg, #E8F1E4 0px, #E8F1E4 320px, #F8F7F4 320px, #F8F7F4 100%)',
      }}
    >
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:py-12">
        {/* Centered Welcome Hero matching Customer Card Reference */}
        <div className="text-center">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#111111] sm:text-4xl">
            You&apos;re in, {data.customer.firstName}!
          </h1>
          <p className="mt-1.5 text-base text-[#5F5F59]">
            Now add your card to your phone, or show this QR code at the counter.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B8F000] px-3.5 py-1 text-xs font-bold text-[#111111]">
              {data.customer.totalVisits} {data.customer.totalVisits === 1 ? 'visit' : 'visits'}
            </span>
            {data.card.cardType === 'stamp' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white/80 px-3.5 py-1 text-xs font-semibold text-[#111111]">
                {stampsRemaining === 0 ? 'Reward ready!' : `${stampsRemaining} stamps to reward`}
              </span>
            )}
          </div>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Left Column: Customer's Unique Loyalty Pass & Scannable QR */}
          <div className="space-y-4 lg:col-span-5">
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
          <div className="space-y-5 lg:col-span-7">
            {/* Referral Stats Dashboard */}
            <Card className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-[#111111]" />
                  <h2 className="text-lg font-bold">Your Referral Dashboard</h2>
                </div>
                <Badge variant="primary">Code: {data.customer.referralCode}</Badge>
              </div>

              <p className="text-xs text-[#5F5F59]">
                Share your invite link. When a friend joins and completes their first visit, you
                both earn a bonus!
              </p>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-3.5 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F5F59]">
                    Joined Link
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-[#111111]">
                    {referrals.totalJoined}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Visited
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-800">
                    {referrals.visitedCount}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Should Visit
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-800">
                    {referrals.pendingVisitCount}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] px-3 py-2 text-xs">
                <span className="min-w-0 flex-1 truncate font-mono text-[#111111]">
                  {referralUrl}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    void navigator.clipboard.writeText(referralUrl);
                    setCopiedRef(true);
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
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">Add to Phone Wallet</h2>
                <button
                  type="button"
                  onClick={() => setGoogleModalOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E3E3DD] bg-[#F4F3EE] px-2.5 py-1 text-[11px] font-bold text-[#111111] hover:bg-[#E8F1E4]"
                >
                  <Eye className="h-3 w-3" />
                  Google Wallet View
                </button>
              </div>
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
            </Card>

            <Modal
              open={googleModalOpen}
              onClose={() => setGoogleModalOpen(false)}
              title="Google Wallet Pass"
              className="max-w-md"
            >
              <GoogleWalletPassView
                shopName={data.program.appearance.shopName}
                programName={data.program.name}
                primaryColor={data.program.appearance.primaryColor}
                logoUrl={data.program.appearance.logoUrl}
                heroImageUrl={data.program.appearance.heroImageUrl}
                customerName={data.customer.firstName}
                metricLabel={data.card.cardType === 'points' ? 'POINTS' : 'STAMPS'}
                metricValue={
                  data.card.cardType === 'points'
                    ? `${data.card.pointsBalance}`
                    : `${data.card.currentStamps} / ${totalStampsTarget}`
                }
                secondaryLabel={data.card.cardType === 'stamp' ? 'TO GO' : 'STATUS'}
                secondaryValue={
                  data.card.cardType === 'stamp'
                    ? stampsRemaining === 0
                      ? 'Reward Ready!'
                      : `${stampsRemaining} to go`
                    : 'Active Member'
                }
                rewardName={data.program.stampConfig?.rewardName || data.program.name}
                qrValue={`FV_CARD:${data.card.publicToken}`}
                serialNumber={data.card.serialNumber}
                saveUrl={googleWalletData?.saveUrl}
                mode={googleWalletData?.mode ?? 'sandbox'}
                note={googleWalletData?.note}
              />
            </Modal>

            {data.card.cardType === 'spin_to_win' && (
              <Card className="space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">Spin to Win</h2>
                  <Badge variant="primary">{data.card.spinCredits} Spins</Badge>
                </div>
                <Button
                  variant="primary"
                  className="w-full"
                  disabled={data.card.spinCredits < 1}
                  onClick={() => void handleSpin()}
                >
                  <Sparkles className="h-4 w-4" />
                  Spin the Prize Wheel
                </Button>
                {spinMessage && <p className="text-xs text-emerald-700">{spinMessage}</p>}
              </Card>
            )}

            <Card className="space-y-3 p-5">
              <h2 className="font-semibold">Self Check-In with Counter Code</h2>
              <form onSubmit={handleCounterTokenCheckin} className="flex gap-2">
                <Input
                  placeholder="Paste rotating counter token…"
                  value={counterQrInput}
                  onChange={(e) => setCounterQrInput(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit" variant="secondary" size="sm">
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

        <Card className="space-y-4 p-6">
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
                    className="flex items-center justify-between rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] px-3 py-2 text-xs"
                  >
                    <span>{t.note || t.type}</span>
                    <span className={t.delta >= 0 ? 'font-bold text-emerald-700' : 'text-amber-700'}>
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
                    className="flex items-center justify-between rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] px-3 py-2 text-xs"
                  >
                    <span>{r.rewardTitle}</span>
                    <Badge variant="success">{r.redemptionCode}</Badge>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex justify-end border-t border-[#E3E3DD] pt-4">
            <Button variant="danger" size="sm" onClick={() => void handleDeleteRequest()}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete My Loyalty Card
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
