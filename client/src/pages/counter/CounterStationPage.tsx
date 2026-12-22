import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Gift,
  Maximize2,
  QrCode,
  RefreshCw,
  Search,
  Stamp,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { QrCameraScanner } from '@/components/counter/QrCameraScanner';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface CounterTokenPayload {
  token: string;
  qrDataUrl: string;
  expiresAt: string;
  ttlSeconds: number;
}

interface CustomerRow {
  _id: string;
  firstName: string;
  email?: string;
  whatsapp?: string;
  totalVisits: number;
  cards: Array<{
    _id: string;
    cardType: string;
    publicToken: string;
    currentStamps: number;
    pointsBalance: number;
    prepaidBalanceCents: number;
    spinCredits: number;
    membershipVisitsRemaining: number;
    visitPackRemaining: number;
  }>;
}

export function CounterStationPage() {
  const { business, user } = useAuth();
  const [counterQr, setCounterQr] = useState<CounterTokenPayload | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [scanToken, setScanToken] = useState('');
  const [spendInr, setSpendInr] = useState('100');
  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [statusBanner, setStatusBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const rotateCounterQr = useCallback(async () => {
    try {
      const res = await apiRequest<CounterTokenPayload>('/qr/counter-token', {
        method: 'POST',
        body: JSON.stringify({ ttlSeconds: 20 }),
      });
      setCounterQr(res);
      setSecondsLeft(res.ttlSeconds);
    } catch {
      // ignore transient error
    }
  }, []);

  const loadCustomers = useCallback(async (query = '') => {
    try {
      const res = await apiRequest<{ items: CustomerRow[] }>(
        `/customers?search=${encodeURIComponent(query)}&limit=10`,
      );
      setCustomers(res.items);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void rotateCounterQr();
    void loadCustomers();
    const rotateInterval = setInterval(() => {
      void rotateCounterQr();
    }, 20_000);
    const tickInterval = setInterval(() => {
      setSecondsLeft((s) => (s > 1 ? s - 1 : 20));
    }, 1000);
    return () => {
      clearInterval(rotateInterval);
      clearInterval(tickInterval);
    };
  }, [rotateCounterQr, loadCustomers]);

  const formatVisitOutcomeMessage = useCallback(
    (cardType?: string, card?: { currentStamps?: number; pointsBalance?: number; spinCredits?: number; membershipVisitsRemaining?: number; visitPackRemaining?: number; currentTierName?: string }, name?: string) => {
      const who = name ? ` for ${name}` : '';
      if (cardType === 'spin_to_win') {
        return card?.spinCredits && card.spinCredits >= 1
          ? `Stamp added${who}! Card full — ready to spin the wheel!`
          : `Stamp added${who}${typeof card?.currentStamps === 'number' ? ` (${card.currentStamps} stamps)` : ''}!`;
      }
      if (cardType === 'points') {
        return `Points added${who} (${card?.pointsBalance ?? 0} pts balance)`;
      }
      if (cardType === 'levels') {
        return `Visit recorded${who} (Tier: ${card?.currentTierName || 'Member'})`;
      }
      if (cardType === 'membership') {
        return `Membership check-in recorded${who} (${card?.membershipVisitsRemaining ?? 0} left)`;
      }
      if (cardType === 'visit_pack') {
        return `1 bundle visit used${who} (${card?.visitPackRemaining ?? 0} remaining)`;
      }
      if (cardType === 'coupon') {
        return `Coupon redeemed${who}!`;
      }
      if (cardType === 'prepaid') {
        return `Prepaid visit recorded${who}!`;
      }
      return `Customer QR scanned — 1 stamp added${who}${typeof card?.currentStamps === 'number' ? ` (Now at ${card.currentStamps} stamps)` : ''}!`;
    },
    [],
  );

  const submitScannedValue = useCallback(
    async (rawCode: string) => {
      if (!rawCode.trim()) return;
      setStatusBanner(null);
      try {
        const amountCents = Math.round((Number(spendInr) || 0) * 100);
        const res = await apiRequest<{
          card?: {
            currentStamps?: number;
            pointsBalance?: number;
            spinCredits?: number;
            membershipVisitsRemaining?: number;
            visitPackRemaining?: number;
            currentTierName?: string;
            cardType?: string;
          };
          halfwayBonusAwarded?: boolean;
        }>('/visits', {
          method: 'POST',
          body: JSON.stringify({
            scannedCode: rawCode.trim(),
            amountSpentCents: amountCents,
          }),
        });
        setScanToken('');
        setStatusBanner({
          ok: true,
          text: formatVisitOutcomeMessage(res.card?.cardType, res.card),
        });
        await loadCustomers(search);
      } catch (err) {
        setStatusBanner({
          ok: false,
          text: err instanceof Error ? err.message : 'Scan rejected',
        });
      }
    },
    [spendInr, search, loadCustomers, formatVisitOutcomeMessage],
  );

  async function processScanToken(e: React.FormEvent) {
    e.preventDefault();
    await submitScannedValue(scanToken);
  }

  async function stampCustomerCard(cardId: string, customerName: string) {
    setStatusBanner(null);
    try {
      const amountCents = Math.round((Number(spendInr) || 0) * 100);
      const res = await apiRequest<{
        card?: {
          currentStamps?: number;
          pointsBalance?: number;
          spinCredits?: number;
          membershipVisitsRemaining?: number;
          visitPackRemaining?: number;
          currentTierName?: string;
          cardType?: string;
        };
      }>('/visits', {
        method: 'POST',
        body: JSON.stringify({
          cardId,
          amountSpentCents: amountCents,
        }),
      });
      setStatusBanner({
        ok: true,
        text: formatVisitOutcomeMessage(res.card?.cardType, res.card, customerName),
      });
      await loadCustomers(search);
    } catch (err) {
      setStatusBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not record visit',
      });
    }
  }

  async function redeemStampCard(cardId: string, customerName: string) {
    setStatusBanner(null);
    try {
      await apiRequest(`/loyalty-cards/${cardId}/redeem-stamp`, { method: 'POST' });
      setStatusBanner({ ok: true, text: `Reward redeemed & card reset for ${customerName}` });
      await loadCustomers(search);
    } catch (err) {
      setStatusBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Redemption failed',
      });
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {});
    } else {
      void document.exitFullscreen().catch(() => {});
    }
  }

  return (
    <div className="min-h-screen bg-[#FFFFFF] p-4 text-[#111111] sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E3E3DD] bg-[#F1F1ED] px-5 py-4">
          <div className="flex items-center gap-3">
            <Link to="/dashboard">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4" />
                Dashboard
              </Button>
            </Link>
            <div>
              <h1 className="font-display text-lg font-bold">
                {business?.name ?? 'Counter'} — Tablet Station
              </h1>
              <p className="text-xs text-[#5F5F59]">
                Operator: {user?.name} ({user?.role})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="success">Anti-Cheat Active</Badge>
            <Button variant="outline" size="sm" onClick={toggleFullscreen}>
              <Maximize2 className="h-4 w-4" />
              Fullscreen
            </Button>
          </div>
        </header>

        {statusBanner && (
          <div
            className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm ${
              statusBanner.ok
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-rose-300 bg-rose-50 text-rose-700'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusBanner.text}</span>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left on desktop, second on mobile: Rotating 20s Counter Check-In QR */}
          <Card className="order-2 flex flex-col items-center justify-between p-5 text-center sm:p-6 lg:order-1 lg:col-span-5">
            <div className="space-y-2">
              <Badge variant="secondary">Rotating Counter QR ({secondsLeft}s)</Badge>
              <h2 className="font-display text-xl font-bold">Customer Self Check-In Code</h2>
              <p className="text-xs text-[#5F5F59]">
                Rotates every 20 seconds with single-use HMAC signatures to block replay scans.
              </p>
            </div>

            <div className="my-6 rounded-3xl border border-[#E3E3DD] bg-white p-4 shadow-xl">
              {counterQr?.qrDataUrl ? (
                <img
                  src={counterQr.qrDataUrl}
                  alt="Counter Check-In QR"
                  className="h-56 w-56"
                />
              ) : (
                <div className="flex h-56 w-56 items-center justify-center text-slate-400">
                  <QrCode className="h-12 w-12" />
                </div>
              )}
            </div>

            <div className="w-full space-y-3">
              {counterQr?.token && (
                <div className="rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[#5F5F59]">
                    Active Signed Token
                  </p>
                  <p className="mt-1 truncate font-mono text-[11px] text-[#111111]">
                    {counterQr.token}
                  </p>
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => void rotateCounterQr()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Rotate Token Now
              </Button>
            </div>
          </Card>

          {/* Right on desktop, FIRST on mobile: Way 1 (Camera/Scanner QR) + Way 2 (Customer Lookup & Direct Stamp) */}
          <div className="order-1 space-y-6 lg:order-2 lg:col-span-7">
            <Card className="space-y-4 p-4 sm:space-y-5 sm:p-6">
              <div>
                <Badge variant="primary">Method 1: Scan Customer QR</Badge>
                <h2 className="mt-2 font-display text-lg font-bold sm:text-xl">
                  Scan Registered Customer’s Unique QR Code
                </h2>
              </div>

              <QrCameraScanner onScanSuccess={submitScannedValue} autoStart />

              {statusBanner && (
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium sm:text-sm ${
                    statusBanner.ok
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-rose-300 bg-rose-50 text-rose-700'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{statusBanner.text}</span>
                </div>
              )}

              <form
                onSubmit={processScanToken}
                className="grid gap-3 border-t border-[#E3E3DD] pt-4 sm:grid-cols-12"
              >
                <div className="sm:col-span-7">
                  <Input
                    label="Or Paste / Barcode-Scan Customer QR Code"
                    placeholder="Customer unique token or card URL…"
                    value={scanToken}
                    onChange={(e) => setScanToken(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    label="Spend (₹)"
                    type="number"
                    min={0}
                    step="1"
                    value={spendInr}
                    onChange={(e) => setSpendInr(e.target.value)}
                  />
                </div>
                <div className="flex items-end sm:col-span-2">
                  <Button type="submit" variant="primary" className="w-full">
                    Stamp
                  </Button>
                </div>
              </form>
            </Card>

            <Card className="p-4 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div>
                  <Badge variant="default">Method 2: Direct Customer Stamp</Badge>
                  <h2 className="mt-1 font-display text-lg font-bold">Quick Customer Lookup</h2>
                </div>
                <div className="flex w-full gap-2 sm:w-auto">
                  <Input
                    placeholder="Search name, email, phone…"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      void loadCustomers(e.target.value);
                    }}
                    className="h-10 w-full sm:h-9 sm:w-52"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Search customers"
                    onClick={() => void loadCustomers(search)}
                  >
                    <Search className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                {customers.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#5F5F59]">
                    No customers joined yet. Share your joining QR to enroll walk-ins.
                  </p>
                ) : (
                  customers.map((c) => {
                    const card = c.cards[0];
                    const actionLabel =
                      card?.cardType === 'spin_to_win'
                        ? '+1 Stamp'
                        : card?.cardType === 'points'
                          ? '+Points'
                          : card?.cardType === 'membership'
                            ? 'Check In'
                            : card?.cardType === 'visit_pack'
                              ? 'Use Visit'
                              : card?.cardType === 'coupon'
                                ? 'Redeem Coupon'
                                : card?.cardType === 'prepaid'
                                  ? 'Record Visit'
                                  : card?.cardType === 'levels'
                                    ? '+Visit'
                                    : '+1 Stamp';
                    const cardSummary = !card
                      ? ''
                      : card.cardType === 'spin_to_win'
                        ? ` · spin_to_win (${card.currentStamps} stamps${card.spinCredits > 0 ? ' · Spin Ready!' : ''})`
                        : card.cardType === 'points'
                          ? ` · points (${card.pointsBalance} pts)`
                          : card.cardType === 'prepaid'
                            ? ` · prepaid (₹${(card.prepaidBalanceCents / 100).toFixed(0)})`
                            : card.cardType === 'membership'
                              ? ` · membership (${card.membershipVisitsRemaining} left)`
                              : card.cardType === 'visit_pack'
                                ? ` · visit_pack (${card.visitPackRemaining} left)`
                                : card.cardType === 'coupon'
                                  ? ` · coupon`
                                  : card.cardType === 'levels'
                                    ? ` · levels`
                                    : ` · stamp (${card.currentStamps} stamps)`;
                    return (
                      <div
                        key={c._id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] px-4 py-3"
                      >
                        <div>
                          <p className="font-semibold text-[#111111]">{c.firstName}</p>
                          <p className="text-xs text-[#5F5F59]">
                            {c.email || c.whatsapp || 'Guest'} · {c.totalVisits} visits
                            {cardSummary}
                          </p>
                        </div>

                        {card && (
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => void stampCustomerCard(card._id, c.firstName)}
                            >
                              <Stamp className="h-3.5 w-3.5" />
                              {actionLabel}
                            </Button>
                            {card.cardType === 'stamp' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => void redeemStampCard(card._id, c.firstName)}
                              >
                                <Gift className="h-3.5 w-3.5" />
                                Redeem
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
