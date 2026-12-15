import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CARD_TYPES,
  CARD_TYPE_META,
  CATEGORY_PRESET_LIST,
  CATEGORY_PRESETS,
  type BusinessCategory,
  type CardType,
} from '@fourthvisit/shared';
import { LoyaltyCardPreview } from '@/components/loyalty/LoyaltyCardPreview';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ArrowRight } from 'lucide-react';

export function InteractiveCardBuilderPreview() {
  const [category, setCategory] = useState<BusinessCategory>('cafe');
  const [cardType, setCardType] = useState<CardType>('stamp');
  const [shopName, setShopName] = useState(CATEGORY_PRESETS.cafe.defaultShopName);
  const [rewardName, setRewardName] = useState(CATEGORY_PRESETS.cafe.defaultRewardName);
  const [primaryColor, setPrimaryColor] = useState(CATEGORY_PRESETS.cafe.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(CATEGORY_PRESETS.cafe.secondaryColor);
  const [totalStamps, setTotalStamps] = useState(CATEGORY_PRESETS.cafe.defaultStamps);

  function applyPreset(next: BusinessCategory) {
    const preset = CATEGORY_PRESETS[next];
    setCategory(next);
    setShopName(preset.defaultShopName);
    setRewardName(preset.defaultRewardName);
    setPrimaryColor(preset.primaryColor);
    setSecondaryColor(preset.secondaryColor);
    setTotalStamps(preset.defaultStamps);
  }

  return (
    <div className="grid items-center gap-8 rounded-3xl border border-[#293247] bg-[#151C2C]/80 p-6 shadow-card lg:grid-cols-12 lg:p-10">
      <div className="space-y-6 lg:col-span-7">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#06B6D4]">
            Live Interactive Builder
          </span>
          <h3 className="mt-1 font-display text-2xl font-bold text-[#F8FAFC]">
            Test your brand before you sign up
          </h3>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Choose a business preset, pick any of the 8 card mechanics, and watch the customer
            pass update live.
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
            Category Presets
          </p>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_PRESET_LIST.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                  category === preset.id
                    ? 'border-[#8B5CF6] bg-[#8B5CF6]/20 text-white'
                    : 'border-[#293247] bg-[#0D1320] text-[#94A3B8] hover:border-[#3B4763] hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
            Card Mechanic
          </p>
          <div className="flex flex-wrap gap-2">
            {CARD_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setCardType(type)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                  cardType === type
                    ? 'border-[#06B6D4] bg-[#06B6D4]/20 text-[#67E8F9]'
                    : 'border-[#293247] bg-[#0D1320] text-[#94A3B8] hover:border-[#3B4763] hover:text-white'
                }`}
              >
                {CARD_TYPE_META[type].title}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Shop Name"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            maxLength={50}
          />
          <Input
            label="Reward Name"
            value={rewardName}
            onChange={(e) => setRewardName(e.target.value)}
            maxLength={60}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
              Primary Color
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-[#293247] bg-[#0D1320] px-3 py-2">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                aria-label="Primary card color"
              />
              <span className="font-mono text-xs text-[#F8FAFC]">{primaryColor}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
              Accent Color
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-[#293247] bg-[#0D1320] px-3 py-2">
              <input
                type="color"
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
                className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                aria-label="Secondary card color"
              />
              <span className="font-mono text-xs text-[#F8FAFC]">{secondaryColor}</span>
            </div>
          </div>

          {cardType === 'stamp' && (
            <div className="space-y-1.5">
              <label
                htmlFor="preview-stamps"
                className="block text-xs font-medium uppercase tracking-wider text-[#94A3B8]"
              >
                Stamps ({totalStamps})
              </label>
              <input
                id="preview-stamps"
                type="range"
                min={4}
                max={12}
                value={totalStamps}
                onChange={(e) => setTotalStamps(Number(e.target.value))}
                className="mt-2.5 w-full accent-[#8B5CF6]"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link to="/register">
            <Button variant="primary">
              Save & Launch This Card
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link to="/design">
            <Button variant="outline">Request Free Custom Design</Button>
          </Link>
        </div>
      </div>

      <div className="flex justify-center lg:col-span-5">
        <LoyaltyCardPreview
          cardType={cardType}
          shopName={shopName}
          categoryLabel={CATEGORY_PRESETS[category].label}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          rewardName={rewardName}
          totalStamps={totalStamps}
          currentStamps={Math.max(1, Math.floor(totalStamps / 2))}
          couponTitle={rewardName}
        />
      </div>
    </div>
  );
}
