import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CARD_TYPES,
  CARD_TYPE_META,
  CATEGORY_PRESET_LIST,
  CATEGORY_PRESETS,
  type BusinessCategory,
  type CardType,
} from '@fourthvisit/shared';
import { Check, QrCode, Upload, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { LoyaltyCardPreview } from '@/components/loyalty/LoyaltyCardPreview';
import { apiRequest, resolveAssetUrl } from '@/lib/api';

interface LoyaltyProgramDoc {
  _id: string;
  name: string;
  cardType: CardType;
  visitCooldownMinutes: number;
  appearance: {
    shopName: string;
    category: BusinessCategory;
    primaryColor: string;
    secondaryColor: string;
    logoUrl?: string;
    heroImageUrl?: string;
    address?: string;
    contactInfo?: string;
  };
  stampConfig?: {
    totalStamps: number;
    rewardName: string;
    autoReset: boolean;
    halfwayRewardEnabled: boolean;
    halfwayRewardName?: string;
  };
  spinToWinConfig?: {
    visitsRequiredPerSpin: number;
    prizes: Array<{ id: string; label: string; probabilityWeight: number; inventory: number | null; color: string }>;
  };
  pointsConfig?: {
    pointsPerVisit: number;
    pointsPerDollar: number;
    expirationDays: number | null;
    thresholds: Array<{ id: string; pointsRequired: number; rewardName: string }>;
  };
  levelsConfig?: {
    allowDowngrade: boolean;
    tiers: Array<{ id: string; name: string; minVisits: number; benefit: string; color: string }>;
  };
  prepaidConfig?: {
    currency: string;
    topUpBonusPercent: number;
    minTopUpCents: number;
    allowNegativeBalance: boolean;
  };
  membershipConfig?: {
    cadence: 'weekly' | 'monthly';
    allowanceVisits: number;
    rolloverEnabled: boolean;
    maxRolloverVisits: number;
    planLabel: string;
  };
  visitPackConfig?: {
    packSize: number;
    packPriceCents: number;
    validityDays: number;
    packName: string;
  };
  couponConfig?: {
    discountType: 'percentage' | 'fixed_cents' | 'free_item';
    discountValue: number;
    couponTitle: string;
    validityDays: number;
    singleUse: boolean;
  };
}

export function CardDesignerPage({
  embedded = false,
  initialProgramId,
}: {
  embedded?: boolean;
  initialProgramId?: string;
} = {}) {
  const queryClient = useQueryClient();
  const initializedRef = useRef(false);
  const { data: programs } = useQuery({
    queryKey: ['loyalty-programs'],
    queryFn: () => apiRequest<LoyaltyProgramDoc[]>('/loyalty-programs'),
  });
  const { data: currentBusiness } = useQuery({
    queryKey: ['business-current'],
    queryFn: () => apiRequest<{ business: { currency?: string } }>('/businesses/current'),
  });

  const [editingId, setEditingId] = useState<string>('new');
  const [name, setName] = useState('Main Loyalty Card');
  const [cardType, setCardType] = useState<CardType>('stamp');
  const [category, setCategory] = useState<BusinessCategory>('cafe');
  const [shopName, setShopName] = useState(CATEGORY_PRESETS.cafe.defaultShopName);
  const [primaryColor, setPrimaryColor] = useState(CATEGORY_PRESETS.cafe.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(CATEGORY_PRESETS.cafe.secondaryColor);
  const [logoUrl, setLogoUrl] = useState('');
  const [heroImageUrl, setHeroImageUrl] = useState('');
  const [address, setAddress] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [cooldownMinutes, setCooldownMinutes] = useState(15);

  // Per-card-type configs
  const [totalStamps, setTotalStamps] = useState(8);
  const [rewardName, setRewardName] = useState('Free Artisanal Coffee');
  const [halfwayEnabled, setHalfwayEnabled] = useState(false);
  const [halfwayName, setHalfwayName] = useState('Free Cookie at Halfway');

  const [visitsPerSpin, setVisitsPerSpin] = useState(1);
  const [spinPrizeText, setSpinPrizeText] = useState('Free Espresso, 15% Off, Free Pastry');

  const [pointsPerVisit, setPointsPerVisit] = useState(10);
  const [pointsPerDollar, setPointsPerDollar] = useState(2);
  const [pointsThreshold, setPointsThreshold] = useState(100);
  const [pointsReward, setPointsReward] = useState('$10 Store Credit');

  const [topUpBonusPercent, setTopUpBonusPercent] = useState(10);
  const [membershipCadence, setMembershipCadence] = useState<'weekly' | 'monthly'>('monthly');
  const [membershipAllowance, setMembershipAllowance] = useState(8);
  const [membershipRollover, setMembershipRollover] = useState(false);

  const [visitPackSize, setVisitPackSize] = useState(10);
  const [visitPackDays, setVisitPackDays] = useState(180);

  const [couponTitle, setCouponTitle] = useState('20% Off Next Visit');
  const [couponValidityDays, setCouponValidityDays] = useState(30);

  const [saving, setSaving] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<'logo' | 'hero' | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [joinQr, setJoinQr] = useState<{ joinUrl: string; qrDataUrl: string } | null>(null);

  useEffect(() => {
    if (!programs || programs.length === 0) return;
    if (initialProgramId) {
      const target = programs.find((p) => p._id === initialProgramId);
      if (target) {
        loadProgramIntoEditor(target);
        initializedRef.current = true;
        return;
      }
    }
    if (!initializedRef.current) {
      loadProgramIntoEditor(programs[0]);
      initializedRef.current = true;
    }
  }, [programs, initialProgramId]);

  function loadProgramIntoEditor(p: LoyaltyProgramDoc) {
    setEditingId(p._id);
    setName(p.name);
    setCardType(p.cardType);
    setCategory(p.appearance.category);
    setShopName(p.appearance.shopName);
    setPrimaryColor(p.appearance.primaryColor);
    setSecondaryColor(p.appearance.secondaryColor);
    setLogoUrl(p.appearance.logoUrl ?? '');
    setHeroImageUrl(p.appearance.heroImageUrl ?? '');
    setAddress(p.appearance.address ?? '');
    setContactInfo(p.appearance.contactInfo ?? '');
    setCooldownMinutes(p.visitCooldownMinutes ?? 15);

    if (p.stampConfig) {
      setTotalStamps(p.stampConfig.totalStamps);
      setRewardName(p.stampConfig.rewardName);
      setHalfwayEnabled(p.stampConfig.halfwayRewardEnabled);
      setHalfwayName(p.stampConfig.halfwayRewardName ?? '');
    }
    if (p.pointsConfig) {
      setPointsPerVisit(p.pointsConfig.pointsPerVisit);
      setPointsPerDollar(p.pointsConfig.pointsPerDollar);
      if (p.pointsConfig.thresholds[0]) {
        setPointsThreshold(p.pointsConfig.thresholds[0].pointsRequired);
        setPointsReward(p.pointsConfig.thresholds[0].rewardName);
      }
    }
    if (p.prepaidConfig) setTopUpBonusPercent(p.prepaidConfig.topUpBonusPercent);
    if (p.membershipConfig) {
      setMembershipCadence(p.membershipConfig.cadence);
      setMembershipAllowance(p.membershipConfig.allowanceVisits);
      setMembershipRollover(p.membershipConfig.rolloverEnabled);
    }
    if (p.visitPackConfig) {
      setVisitPackSize(p.visitPackConfig.packSize);
      setVisitPackDays(p.visitPackConfig.validityDays);
    }
    if (p.couponConfig) {
      setCouponTitle(p.couponConfig.couponTitle);
      setCouponValidityDays(p.couponConfig.validityDays);
    }
  }

  function applyCategoryPreset(next: BusinessCategory) {
    const preset = CATEGORY_PRESETS[next];
    const currentPresetDefault = CATEGORY_PRESETS[category].defaultShopName;
    setCategory(next);
    if (!shopName.trim() || shopName === currentPresetDefault) {
      setShopName(preset.defaultShopName);
    }
    setRewardName(preset.defaultRewardName);
    setPrimaryColor(preset.primaryColor);
    setSecondaryColor(preset.secondaryColor);
    setTotalStamps(preset.defaultStamps);
  }

  async function handleImageUpload(file: File, target: 'logo' | 'hero') {
    setErrorMsg(null);
    setUploadingTarget(target);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const asset = await apiRequest<{ url: string }>('/businesses/upload', {
        method: 'POST',
        body: fd,
      });
      if (target === 'logo') {
        setLogoUrl(asset.url);
        setSavedMsg('Logo uploaded! Click "Save Card" to persist it on your loyalty card.');
      } else {
        setHeroImageUrl(asset.url);
        setSavedMsg('Business image uploaded! Click "Save Card" to persist it on your loyalty card.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingTarget(null);
    }
  }

  async function handleSave() {
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      const spinPrizes = spinPrizeText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((label, idx) => ({
          id: `prize_${idx + 1}`,
          label,
          probabilityWeight: 10,
          inventory: null,
          color: idx % 2 === 0 ? primaryColor : secondaryColor,
        }));

      const payload = {
        name,
        cardType,
        visitCooldownMinutes: cooldownMinutes,
        appearance: {
          shopName,
          category,
          primaryColor,
          secondaryColor,
          logoUrl,
          heroImageUrl,
          address,
          contactInfo,
        },
        stampConfig: {
          totalStamps,
          rewardName,
          autoReset: true,
          halfwayRewardEnabled: halfwayEnabled,
          halfwayRewardName: halfwayName,
        },
        spinToWinConfig: {
          visitsRequiredPerSpin: visitsPerSpin,
          prizes:
            spinPrizes.length >= 2
              ? spinPrizes
              : [
                  { id: 'p1', label: 'Free Drink', probabilityWeight: 10, inventory: null, color: primaryColor },
                  { id: 'p2', label: '15% Off', probabilityWeight: 20, inventory: null, color: secondaryColor },
                ],
        },
        pointsConfig: {
          pointsPerVisit,
          pointsPerDollar,
          expirationDays: null,
          thresholds: [
            { id: 't1', pointsRequired: pointsThreshold, rewardName: pointsReward },
          ],
        },
        levelsConfig: {
          allowDowngrade: false,
          tiers: [
            { id: 'bronze', name: 'Member', minVisits: 0, benefit: 'Standard rewards', color: '#5F5F59' },
            { id: 'silver', name: 'Silver Regular', minVisits: 5, benefit: '10% off Tuesdays', color: '#111111' },
            { id: 'gold', name: 'Gold VIP', minVisits: 15, benefit: 'Priority perks + birthday gift', color: '#F59E0B' },
          ],
        },
        prepaidConfig: {
          currency: currentBusiness?.business?.currency || 'USD',
          topUpBonusPercent,
          minTopUpCents: 1000,
          allowNegativeBalance: false,
        },
        membershipConfig: {
          cadence: membershipCadence,
          allowanceVisits: membershipAllowance,
          rolloverEnabled: membershipRollover,
          maxRolloverVisits: 2,
          planLabel: 'VIP Club',
        },
        visitPackConfig: {
          packSize: visitPackSize,
          packPriceCents: 5000,
          validityDays: visitPackDays,
          packName: `${visitPackSize}-Visit Bundle`,
        },
        couponConfig: {
          discountType: 'percentage',
          discountValue: 20,
          couponTitle,
          validityDays: couponValidityDays,
          singleUse: true,
        },
      };

      if (editingId === 'new') {
        const created = await apiRequest<LoyaltyProgramDoc>('/loyalty-programs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setEditingId(created._id);
      } else {
        await apiRequest(`/loyalty-programs/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }

      if (logoUrl) {
        await apiRequest('/businesses/current', {
          method: 'PATCH',
          body: JSON.stringify({ logoUrl }),
        }).catch(() => {});
      }

      await queryClient.invalidateQueries({ queryKey: ['loyalty-programs'] });
      setSavedMsg('Loyalty card configuration saved!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save card configuration');
    } finally {
      setSaving(false);
    }
  }

  async function openJoinQrModal() {
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ joinUrl: string; qrDataUrl: string }>('/qr/join-code');
      setJoinQr(res);
      setQrModalOpen(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate joining QR code');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {!embedded ? (
          <div>
            <h1 className="font-display text-2xl font-bold">Card Designer</h1>
            <p className="text-sm text-[#5F5F59]">
              Customize your branding, reward rules, and preview live.
            </p>
          </div>
        ) : (
          <p className="text-sm text-[#5F5F59]">
            Update colors, reward rules, or create a new card — changes appear live on the right.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditingId('new');
              setName('New Loyalty Card');
            }}
          >
            + New Card
          </Button>
          <Button variant="outline" size="sm" onClick={() => void openJoinQrModal()}>
            <QrCode className="h-4 w-4" />
            Joining QR
          </Button>
          <Button variant="primary" size="sm" isLoading={saving} onClick={() => void handleSave()}>
            <Check className="h-4 w-4" />
            Save Card
          </Button>
        </div>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/15 px-4 py-2.5 text-sm text-[#166534]">
          {savedMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="order-2 space-y-6 p-4 sm:p-6 lg:order-1 lg:col-span-7">
          {programs && programs.length > 0 && (
            <Select
              label="Editing Program"
              value={editingId}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'new') {
                  setEditingId('new');
                } else {
                  const found = programs.find((p) => p._id === v);
                  if (found) loadProgramIntoEditor(found);
                }
              }}
              options={[
                ...programs.map((p) => ({
                  value: p._id,
                  label: `${p.name} (${CARD_TYPE_META[p.cardType].title})`,
                })),
                { value: 'new', label: '+ Create New Loyalty Card' },
              ]}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Program Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Select
              label="Card Type (8 Modules)"
              value={cardType}
              onChange={(e) => setCardType(e.target.value as CardType)}
              options={CARD_TYPES.map((t) => ({ value: t, label: CARD_TYPE_META[t].title }))}
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-[#5F5F59]">
              Category Presets
            </p>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_PRESET_LIST.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyCategoryPreset(preset.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    category === preset.id
                      ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                      : 'border-[#E3E3DD] bg-[#F4F3EE] text-[#5F5F59]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Shop Display Name"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
            />
            <Input
              label="Visit Cooldown (Minutes)"
              type="number"
              min={0}
              value={cooldownMinutes}
              onChange={(e) => setCooldownMinutes(Number(e.target.value))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5F5F59]">
                Primary Card Color
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] px-3 py-2">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-6 w-8 cursor-pointer bg-transparent"
                />
                <span className="font-mono text-xs">{primaryColor}</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5F5F59]">
                Secondary Accent Color
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] px-3 py-2">
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="h-6 w-8 cursor-pointer bg-transparent"
                />
                <span className="font-mono text-xs">{secondaryColor}</span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#111111]">Business Logo</span>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl('')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    <X className="h-3 w-3" /> Remove
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                {logoUrl && (
                  <img
                    src={resolveAssetUrl(logoUrl)}
                    alt="Uploaded business logo"
                    className="h-10 w-10 shrink-0 rounded-full border border-black/10 bg-white object-cover"
                  />
                )}
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#D2D2CA] bg-white px-3 py-2 text-xs font-medium hover:border-[#111111]">
                  <Upload className="h-3.5 w-3.5 text-[#111111]" />
                  <span>
                    {uploadingTarget === 'logo'
                      ? 'Uploading…'
                      : logoUrl
                        ? 'Change Logo'
                        : 'Upload Logo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleImageUpload(f, 'logo');
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#111111]">Business Image (Banner)</span>
                {heroImageUrl && (
                  <button
                    type="button"
                    onClick={() => setHeroImageUrl('')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    <X className="h-3 w-3" /> Remove
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                {heroImageUrl && (
                  <img
                    src={resolveAssetUrl(heroImageUrl)}
                    alt="Uploaded business banner"
                    className="h-10 w-14 shrink-0 rounded-lg border border-black/10 bg-white object-cover"
                  />
                )}
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#D2D2CA] bg-white px-3 py-2 text-xs font-medium hover:border-[#111111]">
                  <Upload className="h-3.5 w-3.5 text-[#111111]" />
                  <span>
                    {uploadingTarget === 'hero'
                      ? 'Uploading…'
                      : heroImageUrl
                        ? 'Change Image'
                        : 'Upload Image'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleImageUpload(f, 'hero');
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Business Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="248 Mercer St"
            />
            <Input
              label="Business Contact Info"
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              placeholder="(555) 010-2000"
            />
          </div>

          {/* Card-type specific configuration */}
          <div className="space-y-4 rounded-2xl border border-[#E3E3DD] bg-[#F1F1ED] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#111111]">
              {CARD_TYPE_META[cardType].title} Settings
            </p>

            {cardType === 'stamp' && (
              <div className="space-y-3">
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-[#5F5F59]">
                      Stamps to fill card (2–20)
                    </label>
                    <span className="font-display text-2xl font-black text-[#111111] tabular-nums">
                      {totalStamps} <span className="text-xs font-medium text-[#5F5F59]">stamps</span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={20}
                    step={1}
                    aria-label="Stamps to fill card"
                    value={totalStamps}
                    onChange={(e) => setTotalStamps(Number(e.target.value))}
                    className="fv-stamp-slider w-full"
                    style={{
                      background: `linear-gradient(to right, #111111 ${((totalStamps - 2) / (20 - 2)) * 100}%, #E3E3DD ${((totalStamps - 2) / (20 - 2)) * 100}%)`,
                    }}
                  />
                  <div className="flex items-center justify-between px-0.5 text-[11px]">
                    {[2, 4, 6, 8, 10, 12, 15, 18, 20].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setTotalStamps(num)}
                        className={totalStamps === num ? 'font-extrabold text-[#111111]' : 'text-[#5F5F59]'}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                  <Input
                    label="Reward Name"
                    value={rewardName}
                    onChange={(e) => setRewardName(e.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-[#5F5F59]">
                  <input
                    type="checkbox"
                    checked={halfwayEnabled}
                    onChange={(e) => setHalfwayEnabled(e.target.checked)}
                    className="accent-[#111111]"
                  />
                  Enable Halfway Bonus Reward
                </label>
                {halfwayEnabled && (
                  <Input
                    label="Halfway Gift Name"
                    value={halfwayName}
                    onChange={(e) => setHalfwayName(e.target.value)}
                  />
                )}
              </div>
            )}

            {cardType === 'spin_to_win' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Visits Per Spin"
                  type="number"
                  min={1}
                  value={visitsPerSpin}
                  onChange={(e) => setVisitsPerSpin(Number(e.target.value))}
                />
                <Input
                  label="Wheel Prizes (comma-separated)"
                  value={spinPrizeText}
                  onChange={(e) => setSpinPrizeText(e.target.value)}
                />
              </div>
            )}

            {cardType === 'points' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Points per Visit"
                  type="number"
                  value={pointsPerVisit}
                  onChange={(e) => setPointsPerVisit(Number(e.target.value))}
                />
                <Input
                  label="Points per $1 Spent"
                  type="number"
                  value={pointsPerDollar}
                  onChange={(e) => setPointsPerDollar(Number(e.target.value))}
                />
                <Input
                  label="Reward Threshold (Points)"
                  type="number"
                  value={pointsThreshold}
                  onChange={(e) => setPointsThreshold(Number(e.target.value))}
                />
                <Input
                  label="Reward Title"
                  value={pointsReward}
                  onChange={(e) => setPointsReward(e.target.value)}
                />
              </div>
            )}

            {cardType === 'prepaid' && (
              <Input
                label="Top-up Bonus (%)"
                type="number"
                min={0}
                max={100}
                value={topUpBonusPercent}
                onChange={(e) => setTopUpBonusPercent(Number(e.target.value))}
              />
            )}

            {cardType === 'membership' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Renewal Cadence"
                  value={membershipCadence}
                  onChange={(e) => setMembershipCadence(e.target.value as 'weekly' | 'monthly')}
                  options={[
                    { value: 'weekly', label: 'Weekly' },
                    { value: 'monthly', label: 'Monthly' },
                  ]}
                />
                <Input
                  label="Visits per Period"
                  type="number"
                  min={1}
                  value={membershipAllowance}
                  onChange={(e) => setMembershipAllowance(Number(e.target.value))}
                />
                <label className="flex items-center gap-2 text-xs text-[#5F5F59]">
                  <input
                    type="checkbox"
                    checked={membershipRollover}
                    onChange={(e) => setMembershipRollover(e.target.checked)}
                  />
                  Allow unused visit rollover
                </label>
              </div>
            )}

            {cardType === 'visit_pack' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Pack Visit Count"
                  type="number"
                  min={2}
                  value={visitPackSize}
                  onChange={(e) => setVisitPackSize(Number(e.target.value))}
                />
                <Input
                  label="Validity (Days)"
                  type="number"
                  min={1}
                  value={visitPackDays}
                  onChange={(e) => setVisitPackDays(Number(e.target.value))}
                />
              </div>
            )}

            {cardType === 'coupon' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Coupon Offer Title"
                  value={couponTitle}
                  onChange={(e) => setCouponTitle(e.target.value)}
                />
                <Input
                  label="Valid for (Days)"
                  type="number"
                  min={1}
                  value={couponValidityDays}
                  onChange={(e) => setCouponValidityDays(Number(e.target.value))}
                />
              </div>
            )}

            {cardType === 'levels' && (
              <p className="text-xs text-[#5F5F59]">
                Configured with 3 progressive tiers: Member (0+ visits), Silver Regular (5+ visits),
                and Gold VIP (15+ visits). Never downgrades automatically.
              </p>
            )}
          </div>
        </Card>

        <div className="order-1 space-y-4 lg:order-2 lg:col-span-5">
          <Card className="p-4 sm:p-6 lg:sticky lg:top-24">
            <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-[#5F5F59]">
              Live Customer Pass Preview
            </p>
            <LoyaltyCardPreview
              cardType={cardType}
              shopName={shopName}
              categoryLabel={CATEGORY_PRESETS[category].label}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              logoUrl={logoUrl}
              heroImageUrl={heroImageUrl}
              rewardName={cardType === 'points' ? pointsReward : rewardName}
              totalStamps={totalStamps}
              currentStamps={Math.min(totalStamps, 3)}
              membershipTotal={membershipAllowance}
              membershipRemaining={membershipAllowance - 1}
              visitPackTotal={visitPackSize}
              visitPackRemaining={visitPackSize - 2}
              couponTitle={couponTitle}
              address={address}
            />
          </Card>
        </div>
      </div>

      <Modal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        title="Customer Joining QR Code"
        description="Customers scan this QR at your counter to join without downloading an app."
      >
        {joinQr && (
          <div className="space-y-4 text-center">
            <img
              src={joinQr.qrDataUrl}
              alt="Business Joining QR"
              className="mx-auto h-56 w-56 rounded-2xl bg-white p-3"
            />
            <p className="break-all rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] p-2.5 font-mono text-xs text-[#111111]">
              {joinQr.joinUrl}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
