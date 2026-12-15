import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { BusinessCategory, CardType } from '@fourthvisit/shared';
import {
  REFERENCE_NINE_CARDS,
  WalletPassShowcaseCard,
  type ReferenceCardSlug,
} from '@/components/marketing/WalletPassShowcaseCard';
import { StorefrontWalkbyAnimation } from '@/components/marketing/StorefrontWalkbyAnimation';
import {
  AddressAutocompleteInput,
  type SelectedAddress,
} from '@/components/marketing/AddressAutocompleteInput';
import { Input } from '@/components/ui/Input';
import { apiRequest } from '@/lib/api';
import { useAuth, type AuthBusiness, type AuthUser } from '@/context/AuthContext';

interface ShopKindOption {
  label: string;
  category: BusinessCategory;
  photo: string;
}

const SHOP_KINDS: ShopKindOption[] = [
  { label: 'Pet groomer', category: 'pet_grooming', photo: '/assets/counter/tap-stand.jpg' },
  { label: 'Florist', category: 'florist', photo: '/assets/counter/counter-station.jpg' },
  { label: 'Something else', category: 'custom', photo: '/assets/counter/counter-poster.jpg' },
  { label: 'Barber', category: 'barber', photo: '/assets/categories/barber.jpg' },
  { label: 'Hair salon', category: 'custom', photo: '/assets/counter/tap-stand.jpg' },
  { label: 'Nails', category: 'nails', photo: '/assets/counter/counter-station.jpg' },
  { label: 'Beauty or lashes', category: 'lashes', photo: '/assets/counter/counter-station.jpg' },
  { label: 'Café', category: 'cafe', photo: '/assets/categories/cafe.jpg' },
  { label: 'Bakery', category: 'bakery', photo: '/assets/counter/counter-poster.jpg' },
  { label: 'Gym', category: 'gym', photo: '/assets/categories/gym.jpg' },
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
  { name: 'Plum', bg: '#3B1554', text: '#F8FAFC', accent: '#E879F9' },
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
  const [shopKindIdx, setShopKindIdx] = useState(3); // Barber default as in reference
  const [shopName, setShopName] = useState('Northside Coffee');
  const [pinCode, setPinCode] = useState('');
  const [goal, setGoal] = useState(GOAL_OPTIONS[0]);
  const [offer, setOffer] = useState(OFFER_PRESETS[0]);
  const [validity, setValidity] = useState(VALIDITY_OPTIONS[2]);
  const [swatch, setSwatch] = useState(COLOR_SWATCHES[0]);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [address, setAddress] = useState('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | undefined>();
  const [nearbyMessage, setNearbyMessage] = useState(NEARBY_MESSAGES[0]);

  const [email, setEmail] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const liveSpec = {
    ...activeRefCard,
    shopName: shopName || 'Your business',
    bgColor: swatch.bg,
    textColor: swatch.text,
    accentColor: swatch.accent,
    logoText: (shopName || 'YB').slice(0, 2).toUpperCase(),
    logoUrl: logoPreview || undefined,
    footerLeftValue: offer || activeRefCard.footerLeftValue,
  };

  function getOffset(idx: number) {
    let diff = idx - cardIndex;
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
    return diff;
  }

  function selectCardAndContinue() {
    if (activeRefCard.slug === 'challenge') {
      setSwatch(COLOR_SWATCHES[8]); // Paper + Red default matching screenshot
    }
    setStep(2);
  }

  async function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const reg = await apiRequest<{
        accessToken: string;
        user: AuthUser;
        business: AuthBusiness;
        businesses: AuthBusiness[];
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: ownerName,
          email,
          password,
          businessName: shopName,
          category: shopKind.category,
        }),
      });
      setSession(reg);

      await apiRequest('/businesses/onboarding', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${reg.accessToken}`,
          'x-business-id': reg.business.id,
        },
        body: JSON.stringify({
          name: shopName,
          category: shopKind.category,
          address: address || `${shopName} Main Street${pinCode ? ` (${pinCode})` : ''}`,
          contactPhone: whatsapp,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
          averageTicketCents: 1200,
        }),
      });

      if (address && coordinates) {
        await apiRequest('/locations', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${reg.accessToken}`,
            'x-business-id': reg.business.id,
          },
          body: JSON.stringify({
            name: `${shopName} Storefront`,
            address,
            coordinates,
            nearbyAlertMessage: nearbyMessage.replace('{shop}', shopName),
          }),
        }).catch(() => {});
      }

      const backendType = mapSlugToBackendCardType(activeRefCard.slug);
      await apiRequest('/loyalty-programs', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${reg.accessToken}`,
          'x-business-id': reg.business.id,
        },
        body: JSON.stringify({
          name: `${shopName} ${activeRefCard.title}`,
          cardType: backendType,
          visitCooldownMinutes: 15,
          appearance: {
            shopName,
            category: shopKind.category,
            primaryColor: swatch.bg,
            secondaryColor: swatch.accent,
            logoUrl: logoPreview,
            address: address || '',
            contactInfo: email,
          },
          stampConfig: {
            totalStamps: 8,
            rewardName: offer,
            autoReset: true,
            halfwayRewardEnabled: false,
          },
          couponConfig: {
            discountType: 'percentage',
            discountValue: 20,
            couponTitle: offer,
            validityDays:
              validity === '7 days' ? 7 : validity === '14 days' ? 14 : validity === '60 days' ? 60 : 30,
            singleUse: true,
          },
        }),
      });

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

        <div
          className="relative mx-auto mt-8 flex h-[430px] w-full max-w-[1160px] items-center justify-center"
          style={{ perspective: '1300px' }}
        >
          {REFERENCE_NINE_CARDS.map((card, idx) => {
            const offset = getOffset(idx);
            const abs = Math.abs(offset);
            const hidden = abs > 3;
            const translateX = offset * 235;
            const translateZ = -abs * 150;
            const rotateY = offset === 0 ? 0 : offset > 0 ? -16 : 16;
            const scale = offset === 0 ? 1 : Math.max(0.76, 1 - abs * 0.11);

            return (
              <div
                key={card.slug}
                onClick={() => setCardIndex(idx)}
                role="button"
                tabIndex={hidden ? -1 : 0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setCardIndex(idx);
                }}
                aria-label={`Select ${card.title}`}
                aria-hidden={hidden}
                className={`absolute cursor-pointer transition-all duration-300 ease-out ${
                  hidden ? 'pointer-events-none' : ''
                }`}
                style={{
                  zIndex: hidden ? 0 : 20 - abs,
                  opacity: hidden ? 0 : 1,
                  transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                }}
              >
                <WalletPassShowcaseCard spec={card} />
                <div
                  aria-hidden="true"
                  className="pointer-events-none mt-1 h-12 overflow-hidden opacity-20 blur-[1px]"
                  style={{
                    transform: 'scaleY(-1)',
                    maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.6), transparent)',
                    WebkitMaskImage:
                      'linear-gradient(to bottom, rgba(0,0,0,0.6), transparent)',
                  }}
                >
                  <WalletPassShowcaseCard spec={card} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 space-y-5 text-center">
          <div>
            <h2 className="font-sans text-2xl font-bold text-[#111111]">{activeRefCard.title}</h2>
            <p className="mt-1 text-sm text-[#5F5F59]">{activeRefCard.description}</p>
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

  // STEPS 2-10: Borderless Warm Stone Canvas matching uploaded Screenshots 1, 2, 3
  return (
    <div
      className="mk-root flex min-h-screen items-center justify-center bg-[#F4F3EE] px-6 py-12 text-[#111111] sm:px-12"
      style={{
        fontFamily: "'Inter', 'Archivo', system-ui, sans-serif",
        backgroundImage:
          'radial-gradient(circle at 74% 50%, rgba(255,255,255,0.85) 0%, #F4F3EE 46%)',
      }}
    >
      <div className="mx-auto grid w-full max-w-[1120px] items-center gap-12 lg:grid-cols-12">
        {/* Left Clean Borderless Form Column */}
        <div className="space-y-6 lg:col-span-6">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5F5F59] hover:text-[#111111]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>

          {/* STEP 2: Vertical Wheel Picker + Category Portrait Photo */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111]">
                  What kind of place do you run?
                </h1>
                <p className="mt-1 text-sm text-[#5F5F59]">Your card changes to match.</p>
              </div>

              <div className="flex flex-wrap items-center gap-8">
                {/* Vertical Wheel Listbox */}
                <div
                  role="listbox"
                  aria-label="Kinds of place"
                  className="flex min-w-[200px] flex-col gap-1.5 select-none"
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
                        onClick={() => setShopKindIdx(idx)}
                        className={`text-left transition-all ${
                          offset === 0
                            ? 'py-1 text-[28px] font-extrabold tracking-tight text-[#111111]'
                            : abs === 1
                              ? 'text-[17px] font-semibold text-[#7A7A73] hover:text-[#111111]'
                              : abs === 2
                                ? 'text-[15px] font-medium text-[#B0B0A8] hover:text-[#5F5F59]'
                                : 'text-[13px] font-medium text-[#D2D2CA] hover:text-[#94948C]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* Live Category Portrait Photo */}
                <div className="h-[260px] w-[195px] overflow-hidden rounded-[20px] shadow-[0_20px_44px_rgba(17,17,17,0.18)]">
                  <img
                    src={shopKind.photo}
                    alt={shopKind.label}
                    className="h-full w-full object-cover transition-opacity duration-200"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] transition-colors hover:bg-[#C6FB2A]"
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
                label="Business name"
                placeholder="Fade & Co Barbers"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
              />
              <Input
                label="PIN / Postal code (optional)"
                placeholder="500081"
                hint="Your shop’s 6-digit PIN or postal code."
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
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

          {/* STEP 5: Offer */}
          {step === 5 && (
            <div className="max-w-md space-y-5">
              <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111]">
                What is the reward or offer?
              </h1>
              <div className="flex flex-wrap gap-2">
                {OFFER_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setOffer(p)}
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
                onChange={(e) => setOffer(e.target.value)}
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

          {/* STEP 6: Validity */}
          {step === 6 && (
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
                        onClick={() => setSwatch(s)}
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

          {/* STEP 10: Save Card / Create Account */}
          {step === 10 && (
            <form onSubmit={handleFinish} className="max-w-md space-y-4">
              <h1 className="text-[32px] font-extrabold tracking-tight text-[#111111]">
                Your card is ready. Where should we keep it?
              </h1>
              <Input
                label="Your email"
                type="email"
                required
                placeholder="you@shop.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                label="Your name"
                required
                placeholder="Alex Morgan"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
              />
              <Input
                label="WhatsApp number, if you want our help"
                placeholder="+1 555 0100"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
              />
              <Input
                label="Choose a password"
                type="password"
                minLength={8}
                required
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              {error && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#B8F000] px-6 text-sm font-bold text-[#111111] hover:bg-[#C6FB2A]"
              >
                {submitting ? 'Saving your card…' : 'Save my card'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>

        {/* Right Preview Column: Card on Steps 2-7 & 10, Playing Storefront Video on Steps 8-9 */}
        <div className="flex flex-col items-center justify-center lg:col-span-6">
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
              <p className="mt-4 max-w-[290px] text-center text-xs leading-relaxed text-[#5F5F59]">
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
