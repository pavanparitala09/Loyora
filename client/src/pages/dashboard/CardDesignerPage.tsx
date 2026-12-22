import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CARD_TYPES,
  CARD_TYPE_META,
  CATEGORY_PRESET_LIST,
  CATEGORY_PRESETS,
  getDefaultLevelTiers,
  getDefaultPointsThresholds,
  getDefaultSpinPrizes,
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
import {
  CardTypeConfigEditor,
  type AllCardConfigs,
} from '@/components/loyalty/CardTypeConfigEditor';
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

  // Per-card-type configs (shared across all 8 card modules)
  const [configs, setConfigs] = useState<AllCardConfigs>(() => ({
    stampConfig: {
      totalStamps: 8,
      rewardName: 'Free Artisanal Coffee',
      autoReset: true,
      halfwayRewardEnabled: false,
      halfwayRewardName: 'Free Cookie at Halfway',
    },
    spinToWinConfig: {
      visitsRequiredPerSpin: 1,
      prizes: getDefaultSpinPrizes(6),
    },
    pointsConfig: {
      pointsPerVisit: 10,
      pointsPerDollar: 2,
      expirationDays: null,
      thresholds: getDefaultPointsThresholds(),
    },
    levelsConfig: {
      allowDowngrade: false,
      tiers: getDefaultLevelTiers(),
    },
    prepaidConfig: {
      currency: 'INR',
      topUpBonusPercent: 10,
      minTopUpCents: 50000,
      allowNegativeBalance: false,
    },
    membershipConfig: {
      cadence: 'monthly',
      allowanceVisits: 8,
      rolloverEnabled: false,
      maxRolloverVisits: 2,
      planLabel: 'VIP Club',
    },
    visitPackConfig: {
      packSize: 10,
      packPriceCents: 100000,
      validityDays: 180,
      packName: '10-Visit Bundle',
    },
    couponConfig: {
      discountType: 'percentage',
      discountValue: 20,
      couponTitle: '20% Off Next Visit',
      validityDays: 30,
      singleUse: true,
    },
  }));

  function updateConfigs(partial: Partial<AllCardConfigs>) {
    setConfigs((prev) => ({ ...prev, ...partial }));
  }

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

    setConfigs((prev) => ({
      stampConfig: p.stampConfig
        ? {
            totalStamps: p.stampConfig.totalStamps,
            rewardName: p.stampConfig.rewardName,
            autoReset: p.stampConfig.autoReset ?? true,
            halfwayRewardEnabled: Boolean(p.stampConfig.halfwayRewardEnabled),
            halfwayRewardName: p.stampConfig.halfwayRewardName ?? '',
          }
        : prev.stampConfig,
      spinToWinConfig: p.spinToWinConfig?.prizes?.length
        ? {
            visitsRequiredPerSpin: p.spinToWinConfig.visitsRequiredPerSpin ?? 1,
            prizes: p.spinToWinConfig.prizes.map((pr, idx) => ({
              id: pr.id || `prize_${idx + 1}`,
              label: pr.label,
              probabilityWeight: Math.max(1, pr.probabilityWeight ?? 10),
              inventory: pr.inventory ?? null,
              color: pr.color || '#8B5CF6',
            })),
          }
        : prev.spinToWinConfig,
      pointsConfig: p.pointsConfig
        ? {
            pointsPerVisit: p.pointsConfig.pointsPerVisit ?? 10,
            pointsPerDollar: p.pointsConfig.pointsPerDollar ?? 1,
            expirationDays: p.pointsConfig.expirationDays ?? null,
            thresholds: p.pointsConfig.thresholds?.length
              ? p.pointsConfig.thresholds
              : getDefaultPointsThresholds(),
          }
        : prev.pointsConfig,
      levelsConfig: p.levelsConfig?.tiers?.length
        ? {
            allowDowngrade: Boolean(p.levelsConfig.allowDowngrade),
            tiers: p.levelsConfig.tiers,
          }
        : prev.levelsConfig,
      prepaidConfig: p.prepaidConfig
        ? {
            currency: p.prepaidConfig.currency || 'INR',
            topUpBonusPercent: p.prepaidConfig.topUpBonusPercent ?? 10,
            minTopUpCents: p.prepaidConfig.minTopUpCents ?? 1000,
            allowNegativeBalance: Boolean(p.prepaidConfig.allowNegativeBalance),
          }
        : prev.prepaidConfig,
      membershipConfig: p.membershipConfig
        ? {
            cadence: p.membershipConfig.cadence ?? 'monthly',
            allowanceVisits: p.membershipConfig.allowanceVisits ?? 8,
            rolloverEnabled: Boolean(p.membershipConfig.rolloverEnabled),
            maxRolloverVisits: p.membershipConfig.maxRolloverVisits ?? 2,
            planLabel: p.membershipConfig.planLabel || 'VIP Club',
          }
        : prev.membershipConfig,
      visitPackConfig: p.visitPackConfig
        ? {
            packSize: p.visitPackConfig.packSize ?? 10,
            packPriceCents: p.visitPackConfig.packPriceCents ?? 5000,
            validityDays: p.visitPackConfig.validityDays ?? 180,
            packName: p.visitPackConfig.packName || `${p.visitPackConfig.packSize ?? 10}-Visit Bundle`,
          }
        : prev.visitPackConfig,
      couponConfig: p.couponConfig
        ? {
            discountType: p.couponConfig.discountType ?? 'percentage',
            discountValue: p.couponConfig.discountValue ?? 20,
            couponTitle: p.couponConfig.couponTitle || '20% Off Next Visit',
            validityDays: p.couponConfig.validityDays ?? 30,
            singleUse: p.couponConfig.singleUse ?? true,
          }
        : prev.couponConfig,
    }));
  }

  function applyCategoryPreset(next: BusinessCategory) {
    const preset = CATEGORY_PRESETS[next];
    const currentPresetDefault = CATEGORY_PRESETS[category].defaultShopName;
    setCategory(next);
    if (!shopName.trim() || shopName === currentPresetDefault) {
      setShopName(preset.defaultShopName);
    }
    setConfigs((prev) => ({
      ...prev,
      stampConfig: {
        ...prev.stampConfig,
        rewardName: preset.defaultRewardName,
        totalStamps: preset.defaultStamps,
      },
    }));
    setPrimaryColor(preset.primaryColor);
    setSecondaryColor(preset.secondaryColor);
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
        stampConfig: configs.stampConfig,
        spinToWinConfig: {
          visitsRequiredPerSpin: configs.spinToWinConfig.visitsRequiredPerSpin,
          prizes: configs.spinToWinConfig.prizes.map((pr, idx) => ({
            ...pr,
            id: pr.id || `prize_${idx + 1}`,
            label: pr.label.trim() || `Option ${idx + 1}`,
            probabilityWeight: Math.max(1, Math.round(pr.probabilityWeight || 1)),
          })),
        },
        pointsConfig: configs.pointsConfig,
        levelsConfig: configs.levelsConfig,
        prepaidConfig: {
          ...configs.prepaidConfig,
          currency: currentBusiness?.business?.currency || 'INR',
        },
        membershipConfig: configs.membershipConfig,
        visitPackConfig: configs.visitPackConfig,
        couponConfig: configs.couponConfig,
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
            <CardTypeConfigEditor
              cardType={cardType}
              configs={configs}
              onChange={updateConfigs}
            />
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
              rewardName={
                cardType === 'points'
                  ? configs.pointsConfig.thresholds[0]?.rewardName ?? 'Points Reward'
                  : cardType === 'spin_to_win'
                    ? `${configs.spinToWinConfig.prizes.length} wheel prizes`
                    : cardType === 'levels'
                      ? configs.levelsConfig.tiers[configs.levelsConfig.tiers.length - 1]?.benefit ?? 'VIP perks'
                      : configs.stampConfig.rewardName
              }
              totalStamps={configs.stampConfig.totalStamps}
              currentStamps={Math.min(configs.stampConfig.totalStamps, 3)}
              spinPrizes={configs.spinToWinConfig.prizes}
              visitsRequiredPerSpin={configs.spinToWinConfig.visitsRequiredPerSpin}
              pointsBalance={configs.pointsConfig.thresholds[0]?.pointsRequired ?? 100}
              levelTiers={configs.levelsConfig.tiers}
              tierName={configs.levelsConfig.tiers[configs.levelsConfig.tiers.length - 1]?.name ?? 'Gold VIP'}
              prepaidBalanceCents={configs.prepaidConfig.minTopUpCents}
              topUpBonusPercent={configs.prepaidConfig.topUpBonusPercent}
              membershipTotal={configs.membershipConfig.allowanceVisits}
              membershipRemaining={Math.max(1, configs.membershipConfig.allowanceVisits - 1)}
              membershipPlanLabel={configs.membershipConfig.planLabel}
              visitPackTotal={configs.visitPackConfig.packSize}
              visitPackRemaining={Math.max(1, configs.visitPackConfig.packSize - 2)}
              visitPackName={configs.visitPackConfig.packName}
              couponTitle={configs.couponConfig.couponTitle}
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
