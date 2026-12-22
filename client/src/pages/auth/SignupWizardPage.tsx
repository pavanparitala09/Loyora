import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import {
  getDefaultLevelTiers,
  getDefaultPointsThresholds,
  getDefaultSpinPrizes,
  type BusinessCategory,
  type CardType,
} from '@fourthvisit/shared';
import {
  CardTypeConfigEditor,
  type AllCardConfigs,
} from '@/components/loyalty/CardTypeConfigEditor';
import {
  REFERENCE_NINE_CARDS,
  WalletPassShowcaseCard,
  type ReferenceCardSlug,
} from '@/components/marketing/WalletPassShowcaseCard';
import { CardCoverflowStage } from '@/components/marketing/CardCoverflow';
import { StorefrontWalkbyAnimation } from '@/components/marketing/StorefrontWalkbyAnimation';
import {
  AddressAutocompleteInput,
  type SelectedAddress,
} from '@/components/marketing/AddressAutocompleteInput';
import { Input } from '@/components/ui/Input';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { apiRequest } from '@/lib/api';
import { useAuth, type AuthBusiness, type AuthUser } from '@/context/AuthContext';

interface ShopKindOption {
  label: string;
  category: BusinessCategory;
  photo: string;
  swatchIndex: number;
  reward: string;
  totalStamps: number;
  filledStamps: number;
  stampIcon: 'heart' | 'star' | 'coffee' | 'scissors' | 'sparkles' | 'check';
}

const SHOP_KINDS: ShopKindOption[] = [
  {
    label: 'Pet groomer',
    category: 'pet_grooming',
    photo: '/assets/counter/tap-stand.jpg',
    swatchIndex: 7,
    reward: 'A free wash & trim',
    totalStamps: 6,
    filledStamps: 3,
    stampIcon: 'heart',
  },
  {
    label: 'Florist',
    category: 'florist',
    photo: '/assets/counter/counter-station.jpg',
    swatchIndex: 8,
    reward: 'A free mini bouquet',
    totalStamps: 6,
    filledStamps: 3,
    stampIcon: 'sparkles',
  },
  {
    label: 'Something else',
    category: 'custom',
    photo: '/assets/counter/counter-poster.jpg',
    swatchIndex: 0,
    reward: '20% off a visit',
    totalStamps: 8,
    filledStamps: 3,
    stampIcon: 'star',
  },
  {
    label: 'Barber',
    category: 'barber',
    photo: '/assets/categories/barber.jpg',
    swatchIndex: 0,
    reward: 'A free haircut',
    totalStamps: 8,
    filledStamps: 3,
    stampIcon: 'scissors',
  },
  {
    label: 'Hair salon',
    category: 'custom',
    photo: '/assets/counter/tap-stand.jpg',
    swatchIndex: 5,
    reward: 'A free blow-dry',
    totalStamps: 6,
    filledStamps: 3,
    stampIcon: 'scissors',
  },
  {
    label: 'Nails',
    category: 'nails',
    photo: '/assets/counter/counter-station.jpg',
    swatchIndex: 6,
    reward: 'A free gel soak-off',
    totalStamps: 6,
    filledStamps: 3,
    stampIcon: 'sparkles',
  },
  {
    label: 'Beauty or lashes',
    category: 'lashes',
    photo: '/assets/counter/counter-station.jpg',
    swatchIndex: 2,
    reward: 'A free lash fill',
    totalStamps: 6,
    filledStamps: 3,
    stampIcon: 'heart',
  },
  {
    label: 'Café',
    category: 'cafe',
    photo: '/assets/categories/cafe.jpg',
    swatchIndex: 3,
    reward: 'A free coffee',
    totalStamps: 8,
    filledStamps: 3,
    stampIcon: 'coffee',
  },
  {
    label: 'Bakery',
    category: 'bakery',
    photo: '/assets/counter/counter-poster.jpg',
    swatchIndex: 4,
    reward: 'A free pastry',
    totalStamps: 8,
    filledStamps: 3,
    stampIcon: 'star',
  },
  {
    label: 'Gym',
    category: 'gym',
    photo: '/assets/categories/gym.jpg',
    swatchIndex: 1,
    reward: '1 free PT session',
    totalStamps: 8,
    filledStamps: 3,
    stampIcon: 'star',
  },
];

const GOAL_OPTIONS = [
  'Bring customers back more often',
  'Get them to spend more each visit',
  'Sell visit packs upfront',
  'Reward my best customers',
  'Get new customers through their friends',
  'Fill my quiet days',
];

const OFFER_PRESETS = [
  '20% off a visit',
  'A free coffee',
  'A free haircut',
  'Free pastry on visit 8',
];

const VALIDITY_OPTIONS = ['7 days', '14 days', '30 days', '60 days', 'No end date'];

// Exact 9 two-tone circular color swatches from reference Step 7
const COLOR_SWATCHES = [
  { name: 'Black', bg: '#111318', text: '#F8FAFC', accent: '#B8F000' },
  { name: 'Navy', bg: '#14213D', text: '#F8FAFC', accent: '#F5B841' },
  { name: 'Plum', bg: '#3B1554', text: '#F8FAFC', accent: '#F4A9CB' },
  { name: 'Forest', bg: '#063B27', text: '#F8FAFC', accent: '#A3E635' },
  { name: 'Brick', bg: '#5B1218', text: '#F8FAFC', accent: '#FBBF24' },
  { name: 'Sand', bg: '#F2D59B', text: '#111111', accent: '#9A4B16' },
  { name: 'Blush', bg: '#FCE0EC', text: '#111111', accent: '#D81B60' },
  { name: 'Sage', bg: '#DDECE0', text: '#111111', accent: '#1E7E45' },
  { name: 'Paper', bg: '#F3F1EA', text: '#111111', accent: '#D62828' },
];

const NEARBY_MESSAGES = [
  "You're near {shop}. Day: 12 of 22.",
  'Walking past? Show your card today for a quick treat.',
  'Almost at your reward — drop in anytime today.',
  'We’re open now! Tap to open your loyalty pass.',
];

function mapSlugToBackendCardType(slug: ReferenceCardSlug): CardType {
  return slug === 'challenge' ? 'stamp' : slug;
}

export function SignupWizardPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { setSession } = useAuth();

  const [step, setStep] = useState(1);
  const [cardIndex, setCardIndex] = useState(0);
  const [shopKindIdx, setShopKindIdx] = useState(3); // Barber default
  const [shopName, setShopName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [goal, setGoal] = useState(GOAL_OPTIONS[0]);
  const [offer, setOffer] = useState(SHOP_KINDS[3].reward);
  const [validity, setValidity] = useState(VALIDITY_OPTIONS[2]);
  const [stampCount, setStampCount] = useState(SHOP_KINDS[3].totalStamps);
  const [hasCustomStamps, setHasCustomStamps] = useState(false);
  const [swatch, setSwatch] = useState(COLOR_SWATCHES[SHOP_KINDS[3].swatchIndex]);
  const [hasCustomColor, setHasCustomColor] = useState(false);
  const [hasCustomOffer, setHasCustomOffer] = useState(false);
  const [cardConfigs, setCardConfigs] = useState<AllCardConfigs>(() => ({
    stampConfig: {
      totalStamps: SHOP_KINDS[3].totalStamps,
      rewardName: SHOP_KINDS[3].reward,
      autoReset: true,
      halfwayRewardEnabled: false,
      halfwayRewardName: '',
    },
    spinToWinConfig: {
      visitsRequiredPerSpin: 1,
      prizes: getDefaultSpinPrizes(6),
    },
    pointsConfig: {
      pointsPerVisit: 10,
      pointsPerDollar: 1,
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
      packName: '10-Visit Pack',
    },
    couponConfig: {
      discountType: 'percentage',
      discountValue: 20,
      couponTitle: '20% off a visit',
      validityDays: 30,
      singleUse: true,
    },
  }));
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [address, setAddress] = useState('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | undefined>();
  const [nearbyMessage, setNearbyMessage] = useState(NEARBY_MESSAGES[0]);

  const [whatsapp, setWhatsapp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const dragRef = useRef<{
    active: boolean;
    startY: number;
    accY: number;
    moved: boolean;
  }>({ active: false, startY: 0, accY: 0, moved: false });
  const wheelAccRef = useRef(0);

  useEffect(() => {
    const rawDesign = params.get('design');
    if (rawDesign) {
      try {
        const parsed = JSON.parse(decodeURIComponent(rawDesign)) as { cardType?: ReferenceCardSlug };
        const foundIdx = REFERENCE_NINE_CARDS.findIndex((c) => c.slug === parsed.cardType);
        if (foundIdx >= 0) {
          setCardIndex(foundIdx);
          if (parsed.cardType === 'challenge') setSwatch(COLOR_SWATCHES[8]);
          setStep(2);
        }
      } catch {
        // ignore invalid query json
      }
    }
  }, [params]);

  const total = REFERENCE_NINE_CARDS.length;
  const activeRefCard = REFERENCE_NINE_CARDS[cardIndex];
  const shopKind = SHOP_KINDS[shopKindIdx];
  const isCustomConfigSlug =
    activeRefCard.slug !== 'stamp' && activeRefCard.slug !== 'challenge';

  function updateCardConfigs(partial: Partial<AllCardConfigs>) {
    setCardConfigs((prev) => ({ ...prev, ...partial }));
  }

  const topPointsThreshold = cardConfigs.pointsConfig.thresholds[0];
  const lastTier = cardConfigs.levelsConfig.tiers[cardConfigs.levelsConfig.tiers.length - 1];

  const liveSpec = {
    ...activeRefCard,
    shopName: shopName || 'Your business',
    bgColor: swatch.bg,
    textColor: swatch.text,
    accentColor: swatch.accent,
    logoText: (shopName || 'YB').slice(0, 2).toUpperCase(),
    logoUrl: logoPreview || undefined,
    footerLeftValue:
      activeRefCard.slug === 'spin_to_win'
        ? `${cardConfigs.spinToWinConfig.prizes.length} prizes loaded`
        : activeRefCard.slug === 'points'
          ? `${topPointsThreshold?.pointsRequired ?? 100} pts`
          : activeRefCard.slug === 'levels'
            ? lastTier?.benefit ?? 'VIP perks'
            : activeRefCard.slug === 'prepaid'
              ? `+${cardConfigs.prepaidConfig.topUpBonusPercent}% extra`
              : activeRefCard.slug === 'membership'
                ? cardConfigs.membershipConfig.planLabel
                : activeRefCard.slug === 'visit_pack'
                  ? cardConfigs.visitPackConfig.packName
                  : activeRefCard.slug === 'coupon'
                    ? cardConfigs.couponConfig.couponTitle
                    : offer || shopKind.reward || activeRefCard.footerLeftValue,
    footerMidValue:
      activeRefCard.slug === 'stamp'
        ? `${Math.max(0, stampCount - Math.min(shopKind.filledStamps, stampCount - 1))} to go`
        : activeRefCard.slug === 'spin_to_win'
          ? `Every ${cardConfigs.spinToWinConfig.visitsRequiredPerSpin} visit${cardConfigs.spinToWinConfig.visitsRequiredPerSpin === 1 ? '' : 's'}`
          : activeRefCard.slug === 'points'
            ? `${cardConfigs.pointsConfig.pointsPerDollar} pts / ₹1`
            : activeRefCard.slug === 'membership'
              ? cardConfigs.membershipConfig.cadence
              : activeRefCard.slug === 'visit_pack'
                ? `${cardConfigs.visitPackConfig.validityDays}d valid`
                : activeRefCard.slug === 'coupon'
                  ? `${cardConfigs.couponConfig.validityDays}d valid`
                  : activeRefCard.footerMidValue,
    totalStamps:
      activeRefCard.slug === 'stamp'
        ? stampCount
        : activeRefCard.slug === 'spin_to_win'
          ? Math.max(1, cardConfigs.spinToWinConfig.visitsRequiredPerSpin)
          : activeRefCard.slug === 'visit_pack'
            ? Math.min(12, cardConfigs.visitPackConfig.packSize)
            : shopKind.totalStamps,
    filledStamps: Math.min(
      shopKind.filledStamps,
      Math.max(
        0,
        (activeRefCard.slug === 'stamp'
          ? stampCount
          : activeRefCard.slug === 'spin_to_win'
            ? Math.max(1, cardConfigs.spinToWinConfig.visitsRequiredPerSpin)
            : shopKind.totalStamps) - 1,
      ),
    ),
    stampIcon: shopKind.stampIcon,
    topRightLabel:
      activeRefCard.slug === 'spin_to_win' ? 'STAMPS' : activeRefCard.topRightLabel,
    topRightValue:
      activeRefCard.slug === 'stamp'
        ? `${Math.min(shopKind.filledStamps, stampCount - 1)}/${stampCount}`
        : activeRefCard.slug === 'spin_to_win'
          ? `${Math.min(shopKind.filledStamps, Math.max(0, cardConfigs.spinToWinConfig.visitsRequiredPerSpin - 1))}/${cardConfigs.spinToWinConfig.visitsRequiredPerSpin}`
          : activeRefCard.slug === 'levels'
          ? lastTier?.name ?? 'Gold VIP'
          : activeRefCard.slug === 'membership'
            ? `${Math.max(1, cardConfigs.membershipConfig.allowanceVisits - 2)} of ${cardConfigs.membershipConfig.allowanceVisits}`
            : activeRefCard.slug === 'visit_pack'
              ? `${Math.max(1, cardConfigs.visitPackConfig.packSize - 3)}/${cardConfigs.visitPackConfig.packSize}`
              : activeRefCard.topRightValue,
    spinPrizes: cardConfigs.spinToWinConfig.prizes,
    levelTiers: cardConfigs.levelsConfig.tiers,
    pointsPreviewText: `${topPointsThreshold?.pointsRequired ?? 100} pts`,
    prepaidPreviewText: `₹${Math.round(cardConfigs.prepaidConfig.minTopUpCents / 100)}`,
    membershipPreviewText: `${Math.max(1, cardConfigs.membershipConfig.allowanceVisits - 2)} of ${cardConfigs.membershipConfig.allowanceVisits} visits`,
    couponSubtitle: `Valid for ${cardConfigs.couponConfig.validityDays} days · ${cardConfigs.couponConfig.singleUse ? 'Single use' : 'Multi-use'}`,
  };

  function applyShopKind(nextIdx: number) {
    const normalized = (nextIdx + SHOP_KINDS.length) % SHOP_KINDS.length;
    const nextKind = SHOP_KINDS[normalized];
    setShopKindIdx(normalized);
    if (!hasCustomColor && activeRefCard.slug !== 'challenge') {
      setSwatch(COLOR_SWATCHES[nextKind.swatchIndex]);
    }
    if (!hasCustomOffer) {
      setOffer(nextKind.reward);
    }
    if (!hasCustomStamps) {
      setStampCount(nextKind.totalStamps);
    }
  }

  const DRAG_STEP_PX = 28;

  function stepShopKind(delta: number) {
    applyShopKind(shopKindIdx + delta);
  }

  function handleWheelPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    dragRef.current = { active: true, startY: e.clientY, accY: 0, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleWheelPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active) return;
    const dy = e.clientY - dragRef.current.startY;
    dragRef.current.startY = e.clientY;
    dragRef.current.accY += dy;
    if (Math.abs(dragRef.current.accY) > 4) {
      dragRef.current.moved = true;
    }

    while (dragRef.current.accY <= -DRAG_STEP_PX) {
      stepShopKind(1);
      dragRef.current.accY += DRAG_STEP_PX;
    }
    while (dragRef.current.accY >= DRAG_STEP_PX) {
      stepShopKind(-1);
      dragRef.current.accY -= DRAG_STEP_PX;
    }
    setDragOffsetY(Math.max(-12, Math.min(12, dragRef.current.accY * 0.45)));
  }

  function handleWheelPointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    dragRef.current.accY = 0;
    setDragOffsetY(0);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  function handleWheelScroll(e: React.WheelEvent<HTMLDivElement>) {
    e.preventDefault();
    wheelAccRef.current += e.deltaY;
    if (Math.abs(wheelAccRef.current) >= 24) {
      stepShopKind(wheelAccRef.current > 0 ? 1 : -1);
      wheelAccRef.current = 0;
    }
  }

  function selectCardAndContinue() {
    if (activeRefCard.slug === 'challenge') {
      setSwatch(COLOR_SWATCHES[8]); // Paper + Red default matching screenshot
    }
    setStep(2);
  }

  async function handleGoogleFinish(credential: string) {
    setError(null);
    setSubmitting(true);
    try {
      const cleanPhone = whatsapp.trim();
      if (cleanPhone && !/^\d{10}$/.test(cleanPhone)) {
        setError('Please enter a valid 10-digit mobile number (or leave it blank).');
        setSubmitting(false);
        return;
      }
      const effectiveShopName = shopName.trim() || 'My Loyalty Shop';
      const reg = await apiRequest<{
        accessToken: string;
        user: AuthUser;
        business: AuthBusiness | null;
        businesses: AuthBusiness[];
        redirectTo: string;
      }>('/auth/google', {
        method: 'POST',
        body: JSON.stringify({
          credential,
          accountType: 'owner',
          phone: cleanPhone || undefined,
          businessName: effectiveShopName,
          category: shopKind.category,
        }),
      });
      setSession(reg);

      if (!reg.business) {
        navigate(reg.redirectTo || '/dashboard', { replace: true });
        return;
      }

      const businessId = reg.business.id;
      const email = reg.user.email;

      await apiRequest('/businesses/onboarding', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${reg.accessToken}`,
          'x-business-id': businessId,
        },
        body: JSON.stringify({
          name: effectiveShopName,
          category: shopKind.category,
          address: address || `${effectiveShopName} Main Street${pinCode ? ` (${pinCode})` : ''}`,
          contactPhone: whatsapp,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
          averageTicketCents: 10000,
        }),
      });

      if (address && coordinates) {
        await apiRequest('/locations', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${reg.accessToken}`,
            'x-business-id': businessId,
          },
          body: JSON.stringify({
            name: `${effectiveShopName} Storefront`,
            address,
            coordinates,
            nearbyAlertMessage: nearbyMessage.replace('{shop}', effectiveShopName),
          }),
        }).catch(() => {});
      }

      let resolvedLogoUrl = logoPreview;
      if (logoFile) {
        try {
          const fd = new FormData();
          fd.append('file', logoFile);
          const uploaded = await apiRequest<{ url: string }>('/businesses/upload', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${reg.accessToken}`,
              'x-business-id': businessId,
            },
            body: fd,
          });
          if (uploaded?.url) resolvedLogoUrl = uploaded.url;
        } catch {
          // keep data URL preview if upload endpoint unavailable
        }
      }

      if (resolvedLogoUrl) {
        await apiRequest('/businesses/current', {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${reg.accessToken}`,
            'x-business-id': businessId,
          },
          body: JSON.stringify({ logoUrl: resolvedLogoUrl }),
        }).catch(() => {});
      }

      const backendType = mapSlugToBackendCardType(activeRefCard.slug);
      const programPayload = {
        name: `${effectiveShopName} ${activeRefCard.title}`,
        cardType: backendType,
        isDefault: true,
        isActive: true,
        visitCooldownMinutes: 15,
        appearance: {
          shopName: effectiveShopName,
          category: shopKind.category,
          primaryColor: swatch.bg,
          secondaryColor: swatch.accent,
          logoUrl: resolvedLogoUrl,
          address: address || '',
          contactInfo: email,
        },
        stampConfig: {
          ...cardConfigs.stampConfig,
          totalStamps: activeRefCard.slug === 'stamp' ? stampCount : shopKind.totalStamps,
          rewardName: offer || shopKind.reward,
          autoReset: true,
          halfwayRewardEnabled: false,
        },
        spinToWinConfig: cardConfigs.spinToWinConfig,
        pointsConfig: cardConfigs.pointsConfig,
        levelsConfig: cardConfigs.levelsConfig,
        prepaidConfig: {
          ...cardConfigs.prepaidConfig,
          currency: 'INR',
        },
        membershipConfig: cardConfigs.membershipConfig,
        visitPackConfig: cardConfigs.visitPackConfig,
        couponConfig:
          activeRefCard.slug === 'coupon'
            ? cardConfigs.couponConfig
            : {
                discountType: 'percentage',
                discountValue: 20,
                couponTitle: offer,
                validityDays:
                  validity === '7 days'
                    ? 7
                    : validity === '14 days'
                      ? 14
                      : validity === '60 days'
                        ? 60
                        : 30,
                singleUse: true,
              },
      };

      const existingPrograms = await apiRequest<Array<{ _id: string }>>('/loyalty-programs', {
        headers: {
          Authorization: `Bearer ${reg.accessToken}`,
          'x-business-id': businessId,
        },
      }).catch(() => []);

      if (existingPrograms.length > 0) {
        await apiRequest(`/loyalty-programs/${existingPrograms[0]._id}`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${reg.accessToken}`,
            'x-business-id': businessId,
          },
          body: JSON.stringify(programPayload),
        });
      } else {
        await apiRequest('/loyalty-programs', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${reg.accessToken}`,
            'x-business-id': businessId,
          },
          body: JSON.stringify(programPayload),
        });
      }

      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save your card');
    } finally {
      setSubmitting(false);
    }
  }

  // STEP 1: Coverflow Card Chooser
  if (step === 1) {
    return (
      <div
        className="mk-root flex min-h-screen flex-col items-center justify-center overflow-x-clip px-4 py-10 text-[#111111]"
        style={{
          background:
            'radial-gradient(ellipse at 50% 60%, #FFFFFF 0%, #F1F1ED 65%, #EAEAE4 100%)',
        }}
      >
        <h1 className="mk-display text-center text-[36px] text-[#111111] sm:text-[48px]">
          <span className="mk-thin">WHICH CARD</span>{' '}
          <span className="mk-black">DO YOU WANT?</span>
        </h1>

        <CardCoverflowStage
          activeIndex={cardIndex}
          onChangeIndex={setCardIndex}
          className="mt-6 sm:mt-8"
        />

        <div className="mt-4 space-y-4 text-center sm:space-y-5">
          <div>
            <h2 className="font-sans text-2xl font-bold text-[#111111]">{activeRefCard.title}</h2>
            <p className="mt-1 text-sm text-[#5F5F59]">{activeRefCard.description}</p>
            <p className="mt-1.5 text-[11px] font-medium text-[#5F5F59]/80 sm:hidden">
              ← Swipe cards to explore ({cardIndex + 1}/{total}) →
            </p>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setCardIndex((i) => (i - 1 + total) % total)}
              aria-label="Previous card"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E3E3DD] bg-white text-[#111111] shadow-sm hover:border-[#111111]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={selectCardAndContinue}
              className="mk-btn mk-btn-primary rounded-full px-10"
            >
              Choose this card
            </button>
            <button
              type="button"
              onClick={() => setCardIndex((i) => (i + 1) % total)}
              aria-label="Next card"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E3E3DD] bg-white text-[#111111] shadow-sm hover:border-[#111111]"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <p className="text-xs text-[#5F5F59]">
            Already have a card with us?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#111111] underline decoration-[#B8F000] decoration-2 underline-offset-4"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    );
  }

  // Visible window of 7 options for the Step 2 wheel picker
  const wheelOffsets = [-3, -2, -1, 0, 1, 2, 3];
  const resolvedNearbyText = nearbyMessage.replace('{shop}', shopName || 'Your Shop');

  // STEPS 2-10: Mobile-first Upper Card + White Bottom Sheet Form; Desktop Split Canvas
  return (
    <div
      className="mk-root flex min-h-screen flex-col justify-between bg-[#F4F3EE] text-[#111111] lg:items-center lg:justify-center lg:px-12 lg:py-12"
      style={{
        fontFamily: "'Bricolage Grotesque', 'Inter', system-ui, sans-serif",
        backgroundImage:
          'radial-gradient(circle at 50% 22%, rgba(255,255,255,0.85) 0%, #F4F3EE 62%)',
      }}
    >
      <div className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col lg:grid lg:flex-none lg:grid-cols-12 lg:items-center lg:gap-12">
        {/* Form Column: Bottom Rounded Sheet on Mobile (order-2), Left Column on Desktop (lg:order-1) */}
        <div className="order-2 flex-1 rounded-t-[28px] bg-white px-5 pt-5 pb-7 shadow-[0_-12px_36px_rgba(17,17,17,0.08)] space-y-5 lg:order-1 lg:col-span-6 lg:flex-none lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none lg:space-y-6">
          <button
            type="button"
            onClick={() =>
              setStep((s) => {
                if (s === 7 && isCustomConfigSlug) return 5;
                return Math.max(1, s - 1);
              })
            }
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5F5F59] hover:text-[#111111]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>

          {/* STEP 2: Draggable Vertical Wheel Picker + Category Portrait Photo */}
          {step === 2 && (
            <div className="space-y-5 lg:space-y-6">
              <div>
                <h1 className="font-display text-[26px] font-extrabold leading-[1.08] tracking-tight text-[#111111] sm:text-[36px]">
                  What kind of place do you run?
                </h1>
                <p className="mt-1 text-[14px] text-[#5F5F59] sm:text-[15px]">
                  Your card changes to match.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 sm:justify-start sm:gap-8">
                {/* Draggable Vertical Wheel Listbox */}
                <div
                  role="listbox"
                  tabIndex={0}
                  aria-label="Kinds of place"
                  onPointerDown={handleWheelPointerDown}
                  onPointerMove={handleWheelPointerMove}
                  onPointerUp={handleWheelPointerEnd}
                  onPointerCancel={handleWheelPointerEnd}
                  onWheel={handleWheelScroll}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      stepShopKind(1);
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      stepShopKind(-1);
                    }
                  }}
                  style={{ transform: `translateY(${dragOffsetY}px)` }}
                  className="flex min-w-0 flex-1 touch-none cursor-grab flex-col gap-1 select-none transition-transform duration-75 active:cursor-grabbing focus:outline-none sm:min-w-[210px] sm:flex-none sm:gap-1.5"
                >
                  {wheelOffsets.map((offset) => {
                    const idx = (shopKindIdx + offset + SHOP_KINDS.length) % SHOP_KINDS.length;
                    const item = SHOP_KINDS[idx];
                    const abs = Math.abs(offset);
                    return (
                      <button
                        key={`${offset}-${item.label}`}
                        type="button"
                        role="option"
                        aria-selected={offset === 0}
                        onClick={() => {
                          if (dragRef.current.moved) {
                            dragRef.current.moved = false;
                            return;
                          }
                          applyShopKind(idx);
                        }}
                        className={`truncate text-left transition-all ${
                          offset === 0
                            ? 'font-display py-0.5 text-[24px] font-extrabold tracking-tight text-[#111111] sm:py-1 sm:text-[32px]'
                            : abs === 1
                              ? 'text-[16px] font-semibold text-[#7A7A73] hover:text-[#111111] sm:text-[18px]'
                              : abs === 2
                                ? 'text-[14px] font-medium text-[#B0B0A8] hover:text-[#5F5F59] sm:text-[15.5px]'
                                : 'text-[12.5px] font-medium text-[#D2D2CA] hover:text-[#94948C] sm:text-[13.5px]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* Live Category Portrait Photo with Smooth Cross-Fade */}
                <div className="relative h-[196px] w-[138px] shrink-0 overflow-hidden rounded-[20px] bg-[#E5E4DE] shadow-[0_18px_38px_rgba(17,17,17,0.18)] sm:h-[270px] sm:w-[205px] sm:rounded-[22px]">
                  {SHOP_KINDS.map((item, idx) => {
                    const isActive = idx === shopKindIdx;
                    return (
                      <img
                        key={item.label}
                        src={item.photo}
                        alt={item.label}
                        className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 ease-in-out ${
                          isActive ? 'scale-100 opacity-100' : 'pointer-events-none scale-105 opacity-0'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] transition-colors hover:bg-[#C6FB2A] lg:h-11 lg:w-auto"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 3: Shop Name + PIN */}
          {step === 3 && (
            <div className="max-w-md space-y-5">
              <div>
                <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111]">
                  What is it called?
                </h1>
                <p className="mt-1 text-sm text-[#5F5F59]">
                  This goes across the top of your card.
                </p>
              </div>
              <Input
                label="Business name *"
                required
                minLength={2}
                maxLength={100}
                placeholder="Fade & Co Barbers"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
              />
              <Input
                label="PIN / Postal code (optional)"
                maxLength={10}
                placeholder="500081"
                hint="Your shop’s 6-digit PIN or postal code."
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/[^a-zA-Z0-9 -]/g, '').slice(0, 10))}
              />
              <button
                type="button"
                disabled={!shopName.trim()}
                onClick={() => setStep(4)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] transition-colors hover:bg-[#C6FB2A] disabled:opacity-50"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 4: Goal */}
          {step === 4 && (
            <div className="max-w-md space-y-5">
              <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111]">
                What should the card do for you?
              </h1>
              <div className="space-y-2">
                {GOAL_OPTIONS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGoal(g)}
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                      goal === g
                        ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                        : 'border-[#E3E3DD] bg-white text-[#111111] hover:border-[#111111]/40'
                    }`}
                  >
                    <span>{g}</span>
                    {goal === g && <Check className="h-4 w-4" />}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setStep(5)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] hover:bg-[#C6FB2A]"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 5: Offer (Stamp / Challenge) OR Full Card-Type Configuration */}
          {step === 5 && !isCustomConfigSlug && (
            <div className="max-w-md space-y-5">
              <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111]">
                What is the reward or offer?
              </h1>
              <div className="flex flex-wrap gap-2">
                {OFFER_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setHasCustomOffer(true);
                      setOffer(p);
                    }}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                      offer === p
                        ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                        : 'border-[#E3E3DD] bg-white text-[#5F5F59]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <Input
                label="Or write your own"
                value={offer}
                onChange={(e) => {
                  setHasCustomOffer(true);
                  setOffer(e.target.value);
                }}
              />
              <button
                type="button"
                onClick={() => setStep(6)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] hover:bg-[#C6FB2A]"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {step === 5 && isCustomConfigSlug && (
            <div className="max-w-xl space-y-5">
              <div>
                <h1 className="text-[28px] font-extrabold tracking-tight text-[#111111] sm:text-[34px]">
                  {activeRefCard.slug === 'spin_to_win'
                    ? 'Set up your prize wheel'
                    : activeRefCard.slug === 'points'
                      ? 'How do customers earn points?'
                      : activeRefCard.slug === 'levels'
                        ? 'Set up your VIP levels'
                        : activeRefCard.slug === 'prepaid'
                          ? 'Configure your prepaid wallet'
                          : activeRefCard.slug === 'membership'
                            ? 'Set up your membership plan'
                            : activeRefCard.slug === 'visit_pack'
                              ? 'Configure your visit pack'
                              : 'Create your coupon offer'}
                </h1>
                <p className="mt-1 text-sm text-[#5F5F59]">
                  {activeRefCard.slug === 'spin_to_win'
                    ? 'Choose how many options appear on the wheel, each prize, its win chance, and visits required per spin.'
                    : 'Tailor the exact reward rules for this card type. You can always adjust them later.'}
                </p>
              </div>

              <div className="rounded-2xl border border-[#E3E3DD] bg-[#F4F3EE]/80 p-4">
                <CardTypeConfigEditor
                  cardType={mapSlugToBackendCardType(activeRefCard.slug)}
                  configs={cardConfigs}
                  onChange={updateCardConfigs}
                  compact
                />
              </div>

              <button
                type="button"
                onClick={() => setStep(7)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] hover:bg-[#C6FB2A]"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 6: Stamp Count Slider (4 to 15, exact reference design) for Stamp Cards / Validity for others */}
          {step === 6 && activeRefCard.slug === 'stamp' && (
            <div className="max-w-lg space-y-6">
              <div>
                <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111] sm:text-[36px]">
                  How many stamps fill the card?
                </h1>
                <p className="mt-1.5 text-[15px] text-[#5F5F59]">
                  One stamp a visit. Pick any number from 4 to 15.
                </p>
              </div>

              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-[56px] font-black leading-none tracking-tight text-[#111111] tabular-nums">
                  {stampCount}
                </span>
                <span className="text-[16px] font-medium text-[#5F5F59]">stamps</span>
              </div>

              <div className="space-y-3 pt-1">
                <input
                  type="range"
                  min={4}
                  max={15}
                  step={1}
                  aria-label="Number of stamps to fill the card"
                  value={stampCount}
                  onChange={(e) => {
                    setHasCustomStamps(true);
                    setStampCount(Number(e.target.value));
                  }}
                  className="fv-stamp-slider w-full"
                  style={{
                    background: `linear-gradient(to right, #111111 ${((stampCount - 4) / (15 - 4)) * 100}%, #E3E3DD ${((stampCount - 4) / (15 - 4)) * 100}%)`,
                  }}
                />
                <div className="flex items-center justify-between px-1">
                  {Array.from({ length: 12 }, (_, idx) => idx + 4).map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        setHasCustomStamps(true);
                        setStampCount(num);
                      }}
                      className={`w-6 text-center text-[13px] transition-colors ${
                        stampCount === num
                          ? 'font-extrabold text-[#111111]'
                          : 'font-medium text-[#5F5F59] hover:text-[#111111]'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[14px] text-[#5F5F59]">
                {stampCount <= 6
                  ? 'A short card. Easy to finish and bring customers back fast.'
                  : stampCount <= 9
                    ? 'The sweet spot for most local shops.'
                    : stampCount <= 12
                      ? 'A long card. Good when people come every few days.'
                      : 'An extended loyalty card. Best for daily regulars.'}
              </p>

              <button
                type="button"
                onClick={() => setStep(7)}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-[#B8F000] px-7 text-[15px] font-bold text-[#111111] transition hover:bg-[#C6FB2A]"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {step === 6 && activeRefCard.slug !== 'stamp' && (
            <div className="max-w-md space-y-5">
              <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111]">
                How long do they have to use it?
              </h1>
              <div className="flex flex-wrap gap-2">
                {VALIDITY_OPTIONS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setValidity(v)}
                    className={`rounded-full border px-4 py-2 text-sm font-medium ${
                      validity === v
                        ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                        : 'border-[#E3E3DD] bg-white text-[#111111]'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setStep(7)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] hover:bg-[#C6FB2A]"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 7: Make it look like yours (Exact 9 circular two-tone swatches) */}
          {step === 7 && (
            <div className="max-w-md space-y-6">
              <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111]">
                Make it look like yours.
              </h1>

              <div className="space-y-2.5">
                <p className="text-[13px] font-bold text-[#111111]">Colour</p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {COLOR_SWATCHES.map((s) => {
                    const selected = swatch.name === s.name;
                    return (
                      <button
                        key={s.name}
                        type="button"
                        aria-label={`Select ${s.name} color`}
                        onClick={() => {
                          setHasCustomColor(true);
                          setSwatch(s);
                        }}
                        className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-transform ${
                          selected
                            ? 'ring-2 ring-[#111111] ring-offset-2 ring-offset-[#F4F3EE] scale-105'
                            : 'hover:scale-105'
                        }`}
                        style={{
                          backgroundColor: s.bg,
                          border:
                            s.bg === '#F3F1EA' ? '1px solid #D4D2C8' : '1px solid rgba(0,0,0,0.08)',
                        }}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: s.accent }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[13px] font-bold text-[#111111]">Logo (optional)</p>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E3E3DD] bg-white px-5 py-2.5 text-sm font-bold text-[#111111] shadow-sm hover:border-[#111111]">
                  <span>{logoPreview ? 'Change your logo' : 'Add your logo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setLogoFile(f);
                        const reader = new FileReader();
                        reader.onload = () => setLogoPreview(String(reader.result ?? ''));
                        reader.readAsDataURL(f);
                      }
                    }}
                  />
                </label>
                <p className="text-xs text-[#5F5F59]">
                  A PNG or JPG. It goes on every stamp. You can add it later too.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep(8)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] hover:bg-[#C6FB2A]"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 8: Where is <Shop>? (Google Maps / Places Autocomplete + Storefront video right) */}
          {step === 8 && (
            <div className="max-w-md space-y-5">
              <div>
                <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111]">
                  Where is {shopName}?
                </h1>
                <p className="mt-1 text-sm text-[#5F5F59]">
                  When a customer walks by, your card comes up on their lock screen.
                </p>
              </div>

              <AddressAutocompleteInput
                value={address}
                onChange={setAddress}
                onSelectAddress={(picked: SelectedAddress) => {
                  setAddress(picked.formattedAddress);
                  if (picked.lat !== undefined && picked.lng !== undefined) {
                    setCoordinates({ lat: picked.lat, lng: picked.lng });
                  }
                }}
              />

              <button
                type="button"
                onClick={() => setStep(9)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] hover:bg-[#C6FB2A]"
              >
                {address.trim() ? 'Next' : 'Skip this'} <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 9: Nearby Lock Screen Message */}
          {step === 9 && (
            <div className="max-w-md space-y-5">
              <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111]">
                What should it say when they walk by?
              </h1>
              <div className="space-y-2">
                {NEARBY_MESSAGES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setNearbyMessage(m)}
                    className={`block w-full rounded-xl border px-4 py-3 text-left text-xs font-medium ${
                      nearbyMessage === m
                        ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                        : 'border-[#E3E3DD] bg-white text-[#111111]'
                    }`}
                  >
                    {m.replace('{shop}', shopName)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setStep(10)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] hover:bg-[#C6FB2A]"
              >
                Make my card <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 10: Save Card with Google Sign-In ONLY */}
          {step === 10 && (
            <div className="max-w-md space-y-5">
              <div>
                <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111]">
                  Your card is ready. Save it with Google.
                </h1>
                <p className="mt-1.5 text-sm text-[#5F5F59]">
                  Sign in with your Google account to create your business dashboard and launch your
                  loyalty card instantly.
                </p>
              </div>

              <Input
                label="Mobile / WhatsApp number (optional)"
                type="tel"
                inputMode="numeric"
                minLength={10}
                maxLength={10}
                pattern="[0-9]{10}"
                title="Enter a valid 10-digit mobile number"
                placeholder="9876543210"
                hint="10-digit mobile number. Google doesn’t share your phone automatically."
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, '').slice(0, 10))}
              />

              <div className="rounded-2xl border border-[#E3E3DD] bg-white p-5">
                <GoogleSignInButton
                  onCredential={(cred) => void handleGoogleFinish(cred)}
                  onError={setError}
                  disabled={submitting}
                />
                {submitting && (
                  <p className="mt-3 text-center text-xs font-medium text-[#5F5F59]">
                    Saving your card & launching your dashboard…
                  </p>
                )}
              </div>

              {error && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
                  {error}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Preview Column: Upper Hero Card on Mobile (order-1), Right Column on Desktop (lg:order-2) */}
        <div className="order-1 flex flex-col items-center justify-center px-4 pt-5 pb-6 lg:order-2 lg:col-span-6 lg:p-0">
          {step === 8 || step === 9 ? (
            <StorefrontWalkbyAnimation
              shopName={shopName}
              accentColor={swatch.accent}
              logoText={liveSpec.logoText}
              logoUrl={logoPreview || undefined}
              notificationText={resolvedNearbyText}
            />
          ) : (
            <div className="flex flex-col items-center">
              <WalletPassShowcaseCard spec={liveSpec} size="lg" />
              <p className="mt-5 hidden max-w-[330px] text-center text-[13px] leading-relaxed text-[#5F5F59] lg:block">
                The card your customers add to Apple Wallet or Google Wallet. It changes as you
                answer.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
