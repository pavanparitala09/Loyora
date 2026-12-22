import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarHeart,
  CheckCircle2,
  Copy,
  Download,
  Gift,
  Maximize2,
  QrCode,
  Stamp,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { QrCameraScanner } from '@/components/counter/QrCameraScanner';
import { apiRequest } from '@/lib/api';

type ResolvedQrResult =
  | {
      kind: 'customer_card';
      card: { _id: string; cardType: string; currentStamps: number; pointsBalance: number; serialNumber: string };
      customer: { _id: string; firstName: string; email?: string; totalVisits: number; segment: string };
      program?: { name?: string; stampConfig?: { totalStamps?: number; rewardName?: string } };
      pendingRewards: Array<{ _id: string; rewardTitle: string; redemptionCode: string }>;
    }
  | {
      kind: 'reward_redeem';
      redemption: {
        _id: string;
        rewardTitle: string;
        redemptionCode: string;
        status: string;
        customerId?: { firstName?: string };
      };
    }
  | {
      kind: 'event_checkin';
      event: { _id: string; name: string; status: string; qrToken: string };
    };

export function QrScannerHubPage() {
  const queryClient = useQueryClient();
  const [manualCode, setManualCode] = useState('');
  const [resolved, setResolved] = useState<ResolvedQrResult | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const processingRef = useRef(false);

  const { data: joinQr } = useQuery({
    queryKey: ['join-qr'],
    queryFn: () => apiRequest<{ joinUrl: string; qrDataUrl: string }>('/qr/join-code'),
  });

  const handleScan = useCallback(
    async (raw: string) => {
      const cleaned = raw.trim();
      if (!cleaned || processingRef.current) return;
      processingRef.current = true;
      setNotice(null);
      try {
        const res = await apiRequest<ResolvedQrResult>('/qr/resolve', {
          method: 'POST',
          body: JSON.stringify({ scannedCode: cleaned }),
        });
        setManualCode('');

        if (res.kind === 'customer_card') {
          const stampRes = await apiRequest<{
            card?: {
              currentStamps?: number;
              pointsBalance?: number;
              spinCredits?: number;
              membershipVisitsRemaining?: number;
              visitPackRemaining?: number;
              currentTierName?: string;
            };
          }>('/visits', {
            method: 'POST',
            body: JSON.stringify({ cardId: res.card._id, bypassCooldown: true }),
          });
          const target = res.program?.stampConfig?.totalStamps ?? 8;
          const updatedStamps = stampRes.card?.currentStamps ?? res.card.currentStamps + 1;
          const updatedPoints = stampRes.card?.pointsBalance ?? res.card.pointsBalance;
          setResolved({
            ...res,
            card: {
              ...res.card,
              currentStamps: updatedStamps,
              pointsBalance: updatedPoints,
            },
          });
          const msg =
            res.card.cardType === 'spin_to_win'
              ? stampRes.card?.spinCredits && stampRes.card.spinCredits >= 1
                ? `+1 stamp added for ${res.customer.firstName}! Card full — ready to spin!`
                : `+1 stamp added for ${res.customer.firstName}! (${updatedStamps} stamps)`
              : res.card.cardType === 'points'
                ? `Points added for ${res.customer.firstName}! (${updatedPoints} pts)`
                : res.card.cardType === 'levels'
                  ? `Visit recorded for ${res.customer.firstName}! (Tier: ${stampRes.card?.currentTierName || 'Member'})`
                  : res.card.cardType === 'membership'
                    ? `Membership check-in for ${res.customer.firstName}! (${stampRes.card?.membershipVisitsRemaining ?? 0} left)`
                    : res.card.cardType === 'visit_pack'
                      ? `1 visit used for ${res.customer.firstName}! (${stampRes.card?.visitPackRemaining ?? 0} left)`
                      : res.card.cardType === 'coupon'
                        ? `Coupon redeemed for ${res.customer.firstName}!`
                        : `+1 stamp added for ${res.customer.firstName}! (${updatedStamps}/${target})`;
          setNotice({
            ok: true,
            text: msg,
          });
          await queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
          await queryClient.invalidateQueries({ queryKey: ['customers'] });
          return;
        }

        if (res.kind === 'reward_redeem' && res.redemption.status === 'issued') {
          const redeemed = await apiRequest<{ rewardTitle: string }>('/rewards/redeem-by-qr', {
            method: 'POST',
            body: JSON.stringify({ code: res.redemption.redemptionCode }),
          });
          setResolved(null);
          setNotice({
            ok: true,
            text: `Reward redeemed automatically: ${redeemed.rewardTitle}`,
          });
          await queryClient.invalidateQueries({ queryKey: ['rewards-hub'] });
          return;
        }

        setResolved(res);
      } catch (err) {
        setResolved(null);
        setNotice({
          ok: false,
          text: err instanceof Error ? err.message : 'Unable to identify QR code',
        });
      } finally {
        processingRef.current = false;
      }
    },
    [queryClient],
  );

  async function confirmStamp(cardId: string, customerName: string) {
    setNotice(null);
    try {
      const res = await apiRequest<{ card?: { currentStamps?: number } }>('/visits', {
        method: 'POST',
        body: JSON.stringify({ cardId, bypassCooldown: true }),
      });
      setNotice({
        ok: true,
        text: `Stamped ${customerName}! Now at ${res.card?.currentStamps ?? 'updated'} stamps.`,
      });
      setResolved(null);
      await queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Stamp failed' });
    }
  }

  async function fulfillVoucher(code: string) {
    setNotice(null);
    try {
      const res = await apiRequest<{ rewardTitle: string }>('/rewards/redeem-by-qr', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setNotice({ ok: true, text: `Reward redeemed: ${res.rewardTitle}` });
      setResolved(null);
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Redemption failed' });
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">QR Codes & Scanner</h1>
          <p className="mt-1 text-xs text-[#5F5F59] sm:text-sm">
            Scan customer loyalty QRs, event check-in QRs, or reward vouchers from mobile or desktop.
          </p>
        </div>
        <Link to="/counter">
          <Button variant="primary" size="sm">
            <Maximize2 className="h-4 w-4" />
            Fullscreen Tablet Mode
          </Button>
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Universal Scanner */}
        <Card className="space-y-4 p-4 sm:p-6 lg:col-span-7">
          <div>
            <Badge variant="primary">Universal QR Scanner</Badge>
            <h2 className="mt-2 font-display text-lg font-bold">
              Scan Customer Card, Reward Voucher, or Event QR
            </h2>
          </div>

          <QrCameraScanner onScanSuccess={handleScan} scannerId="hub-qr-scanner" autoStart />

          {notice && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                notice.ok
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-rose-300 bg-rose-50 text-rose-700'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notice.text}</span>
            </div>
          )}

          {/* Instant Stamped Receipt Card */}
          {resolved?.kind === 'customer_card' && (
            <div className="space-y-3 rounded-2xl border-2 border-[#111111] bg-[#B8F000]/25 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Badge variant="success">
                    {resolved.card.cardType === 'stamp' || resolved.card.cardType === 'spin_to_win'
                      ? 'Stamp Added'
                      : resolved.card.cardType === 'coupon'
                        ? 'Coupon Redeemed'
                        : 'Visit Recorded'}
                  </Badge>
                  <p className="mt-1 font-display text-xl font-extrabold">
                    {resolved.customer.firstName}
                  </p>
                  <p className="text-xs text-[#5F5F59]">
                    {resolved.customer.email || `${resolved.customer.totalVisits + 1} visits`} · Code{' '}
                    {resolved.card.serialNumber}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-2xl font-extrabold">
                    {resolved.card.cardType === 'stamp'
                      ? `${resolved.card.currentStamps} / ${resolved.program?.stampConfig?.totalStamps ?? 8}`
                      : resolved.card.cardType === 'points'
                        ? `${resolved.card.pointsBalance} pts`
                        : resolved.card.cardType.replace(/_/g, ' ')}
                  </p>
                  <p className="text-[11px] font-semibold text-[#5F5F59]">
                    {resolved.program?.name ?? 'Loyalty Card'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void confirmStamp(resolved.card._id, resolved.customer.firstName)}
                >
                  <Stamp className="h-4 w-4" />
                  Add 1 More Stamp
                </Button>
                <Link to={`/dashboard/customers/${resolved.customer._id}`}>
                  <Button variant="outline" size="sm">
                    View Full Profile
                  </Button>
                </Link>
              </div>
            </div>
          )}

          {resolved?.kind === 'reward_redeem' && (
            <div className="space-y-3 rounded-2xl border-2 border-[#111111] bg-[#C5EBCF]/50 p-4">
              <Badge variant="primary">Reward Voucher QR</Badge>
              <p className="font-display text-xl font-extrabold">{resolved.redemption.rewardTitle}</p>
              <p className="text-xs text-[#5F5F59]">
                Customer: {resolved.redemption.customerId?.firstName || 'Member'} · Code{' '}
                <span className="font-mono">{resolved.redemption.redemptionCode}</span> · Status:{' '}
                <strong>{resolved.redemption.status}</strong>
              </p>
              {resolved.redemption.status === 'issued' ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void fulfillVoucher(resolved.redemption.redemptionCode)}
                >
                  <Gift className="h-4 w-4" />
                  Confirm Redemption
                </Button>
              ) : (
                <Badge variant="danger">Already {resolved.redemption.status}</Badge>
              )}
            </div>
          )}

          {resolved?.kind === 'event_checkin' && (
            <div className="space-y-2 rounded-2xl border-2 border-[#111111] bg-[#F4F3EE] p-4">
              <Badge variant="primary">Event QR Identified</Badge>
              <p className="font-display text-lg font-extrabold">{resolved.event.name}</p>
              <Link to={`/dashboard/events/${resolved.event._id}`}>
                <Button variant="primary" size="sm" className="mt-1">
                  <CalendarHeart className="h-4 w-4" />
                  Manage Event & Participants
                </Button>
              </Link>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleScan(manualCode);
            }}
            className="flex gap-2 border-t border-[#E3E3DD] pt-4"
          >
            <div className="flex-1">
              <Input
                placeholder="Paste customer token, FV-XXXXXX pass code, or voucher code…"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
              />
            </div>
            <Button type="submit" variant="outline">
              Verify
            </Button>
          </form>
        </Card>

        {/* Business Enrollment QR */}
        <Card className="flex flex-col items-center justify-between p-5 text-center sm:p-6 lg:col-span-5">
          <div>
            <Badge variant="default">Business Enrollment QR</Badge>
            <h2 className="mt-2 font-display text-lg font-bold">Customer Self-Signup Poster</h2>
            <p className="mt-1 text-xs text-[#5F5F59]">
              New walk-in customers scan this to enroll and get their personal loyalty card QR.
            </p>
          </div>

          {joinQr ? (
            <img
              src={joinQr.qrDataUrl}
              alt="Business Enrollment QR"
              className="my-5 h-52 w-52 rounded-2xl border border-[#E3E3DD] bg-white p-2.5"
            />
          ) : (
            <div className="my-5 flex h-52 w-52 items-center justify-center rounded-2xl bg-[#F4F3EE]">
              <QrCode className="h-10 w-10 text-[#5F5F59]" />
            </div>
          )}

          <div className="w-full space-y-2">
            {joinQr && (
              <>
                <p className="truncate rounded-xl bg-[#F4F3EE] px-3 py-2 font-mono text-[11px]">
                  {joinQr.joinUrl}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void navigator.clipboard.writeText(joinQr.joinUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copied ? 'Copied!' : 'Copy Link'}
                  </Button>
                  <a
                    href={joinQr.qrDataUrl}
                    download="business-enrollment-qr.png"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#B8F000] text-xs font-bold text-[#111111]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                </div>
              </>
            )}
            <Link to="/dashboard/counter-kit" className="block pt-1 text-xs font-bold underline">
              Open Printable Counter Kit →
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
