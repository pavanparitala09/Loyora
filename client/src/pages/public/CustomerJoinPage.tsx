import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { LoyaltyCardPreview } from '@/components/loyalty/LoyaltyCardPreview';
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

interface PublicBusinessResponse {
  business: { id: string; name: string; slug: string; category: string };
  programs: Array<{
    _id: string;
    name: string;
    cardType: CardType;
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
  }>;
}

const MONTH_OPTIONS = [
  { value: '', label: 'Select month' },
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

export function CustomerJoinPage() {
  const { businessSlug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [data, setData] = useState<PublicBusinessResponse | null>(null);
  const [selectedProgramId, setSelectedProgramId] = useState<string>('');
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [birthdayMonth, setBirthdayMonth] = useState('');
  const [birthdayDay, setBirthdayDay] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const referralCode = params.get('ref') ?? '';
  const locationSlug = params.get('loc') ?? '';

  useEffect(() => {
    if (!businessSlug) return;
    apiRequest<PublicBusinessResponse>(`/customers/public/business/${businessSlug}`)
      .then((res) => {
        setData(res);
        setSelectedProgramId(res.programs[0]?._id ?? '');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Shop not found'))
      .finally(() => setLoading(false));
  }, [businessSlug]);

  const activeProgram =
    data?.programs.find((p) => p._id === selectedProgramId) ?? data?.programs[0];

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (firstName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^\d{10}$/.test(whatsapp.trim())) {
      setError('Please enter a valid 10-digit WhatsApp number.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!consent) {
      setError('Please accept the privacy terms to receive your card.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ publicCardUrl: string }>(
        `/customers/public/join/${businessSlug}`,
        {
          method: 'POST',
          body: JSON.stringify({
            firstName: firstName.trim(),
            whatsapp: whatsapp.trim(),
            email: email.trim() || undefined,
            birthdayMonth: birthdayMonth ? Number(birthdayMonth) : undefined,
            birthdayDay: birthdayDay ? Number(birthdayDay) : undefined,
            privacyConsent: true,
            programId: activeProgram?._id,
            locationSlug: locationSlug || undefined,
            referralCode: referralCode || undefined,
          }),
        },
      );
      navigate(res.publicCardUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join loyalty program');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] text-[#5F5F59]">
        Loading loyalty card…
      </div>
    );
  }

  if (!data || !activeProgram) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFFFF] p-6 text-center text-[#111111]">
        <Card className="max-w-md p-8">
          <h1 className="font-display text-xl font-bold">Loyalty program unavailable</h1>
          <p className="mt-2 text-sm text-[#5F5F59]">{error ?? 'Check your QR link.'}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFFFF] px-4 py-10 text-[#111111]">
      <div className="mx-auto grid max-w-4xl items-center gap-8 lg:grid-cols-2">
        <div className="flex justify-center">
          <LoyaltyCardPreview
            cardType={activeProgram.cardType}
            shopName={activeProgram.appearance.shopName}
            primaryColor={activeProgram.appearance.primaryColor}
            secondaryColor={activeProgram.appearance.secondaryColor}
            logoUrl={activeProgram.appearance.logoUrl}
            heroImageUrl={activeProgram.appearance.heroImageUrl}
            rewardName={
              activeProgram.cardType === 'points'
                ? activeProgram.pointsConfig?.thresholds?.[0]?.rewardName
                : activeProgram.cardType === 'spin_to_win'
                  ? `${activeProgram.spinToWinConfig?.prizes?.length ?? 0} prizes on wheel`
                  : activeProgram.stampConfig?.rewardName
            }
            totalStamps={activeProgram.stampConfig?.totalStamps}
            currentStamps={0}
            spinSpinsAvailable={0}
            spinPrizes={activeProgram.spinToWinConfig?.prizes}
            visitsRequiredPerSpin={activeProgram.spinToWinConfig?.visitsRequiredPerSpin}
            pointsBalance={0}
            levelTiers={activeProgram.levelsConfig?.tiers}
            tierName={activeProgram.levelsConfig?.tiers?.[0]?.name}
            prepaidBalanceCents={0}
            topUpBonusPercent={activeProgram.prepaidConfig?.topUpBonusPercent}
            membershipTotal={activeProgram.membershipConfig?.allowanceVisits}
            membershipRemaining={activeProgram.membershipConfig?.allowanceVisits}
            membershipPlanLabel={activeProgram.membershipConfig?.planLabel}
            visitPackTotal={activeProgram.visitPackConfig?.packSize}
            visitPackRemaining={activeProgram.visitPackConfig?.packSize}
            visitPackName={activeProgram.visitPackConfig?.packName}
            couponTitle={activeProgram.couponConfig?.couponTitle}
            customerName={firstName || 'Your Name'}
            address={activeProgram.appearance.address}
          />
        </div>

        <Card className="p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#111111]">
            <Sparkles className="h-4 w-4" />
            Instant Digital Pass · No App Required
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold">
            Join {data.business.name}
          </h1>
          <p className="mt-1 text-sm text-[#5F5F59]">
            Enter your full name and WhatsApp number to unlock your loyalty card and save it to your phone wallet.
          </p>

          {referralCode && (
            <div className="mt-3 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-3 py-2 text-xs text-[#166534]">
              Invited via referral code <strong className="font-mono">{referralCode}</strong> — bonus
              applies after your first qualifying visit!
            </div>
          )}

          <form onSubmit={handleJoin} className="mt-5 space-y-4">
            {data.programs.length > 1 && (
              <Select
                label="Choose Loyalty Card"
                value={selectedProgramId}
                onChange={(e) => setSelectedProgramId(e.target.value)}
                options={data.programs.map((p) => ({ value: p._id, label: p.name }))}
              />
            )}

            <Input
              label="Full Name *"
              required
              minLength={2}
              maxLength={100}
              placeholder="Alex Sharma"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="WhatsApp Number *"
                type="tel"
                inputMode="numeric"
                required
                minLength={10}
                pattern="[0-9]{10}"
                title="Enter a valid 10-digit WhatsApp number"
                placeholder="9876543210"
                hint="10-digit WhatsApp number"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, ''))}
              />
              <Input
                label="Email (Optional)"
                type="email"
                maxLength={120}
                placeholder="alex@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Birthday Month (Optional)"
                value={birthdayMonth}
                onChange={(e) => setBirthdayMonth(e.target.value)}
                options={MONTH_OPTIONS}
              />
              <Input
                label="Birthday Day (Optional)"
                type="number"
                min={1}
                max={
                  birthdayMonth === '2'
                    ? 29
                    : ['4', '6', '9', '11'].includes(birthdayMonth)
                      ? 30
                      : 31
                }
                placeholder="1 - 31"
                value={birthdayDay}
                onChange={(e) => setBirthdayDay(e.target.value)}
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#5F5F59]">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-[#111111]"
              />
              <span>
                I accept the shop’s privacy terms to manage my loyalty card and receive reward
                updates.
              </span>
            </label>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700">
                {error}
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={submitting}>
              Get My Loyalty Card
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
