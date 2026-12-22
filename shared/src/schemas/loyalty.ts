import { z } from 'zod';

export const CARD_TYPES = [
  'stamp',
  'spin_to_win',
  'points',
  'levels',
  'prepaid',
  'membership',
  'visit_pack',
  'coupon',
] as const;

export type CardType = (typeof CARD_TYPES)[number];

export const CARD_TYPE_META: Record<
  CardType,
  { id: CardType; title: string; subtitle: string; badge: string }
> = {
  stamp: {
    id: 'stamp',
    title: 'Stamp Card',
    subtitle: 'Classic digital punch card with automatic cycle resets & halfway perks',
    badge: 'Most Popular',
  },
  spin_to_win: {
    id: 'spin_to_win',
    title: 'Spin to Win',
    subtitle: 'Server-weighted prize wheel unlocked on qualifying visits',
    badge: 'Gamified',
  },
  points: {
    id: 'points',
    title: 'Points Card',
    subtitle: 'Earn points per ₹1 spent or visit with multi-tier reward thresholds',
    badge: 'Spend-Based',
  },
  levels: {
    id: 'levels',
    title: 'Levels / VIP Tiers',
    subtitle: 'Automatic tier upgrades as customers hit visit milestones',
    badge: 'Retention',
  },
  prepaid: {
    id: 'prepaid',
    title: 'Prepaid Balance',
    subtitle: 'Stored-value wallet with top-up bonuses and instant checkout deductions',
    badge: 'Cashflow',
  },
  membership: {
    id: 'membership',
    title: 'Membership',
    subtitle: 'Recurring weekly or monthly visit allowances with rollover rules',
    badge: 'Recurring',
  },
  visit_pack: {
    id: 'visit_pack',
    title: 'Visit Pack',
    subtitle: 'Pre-purchased bundles of visits with expiry and remaining count',
    badge: 'Bundles',
  },
  coupon: {
    id: 'coupon',
    title: 'Coupon',
    subtitle: 'Single-use promotional discount vouchers with controlled validity',
    badge: 'Acquisition',
  },
};

export const stampConfigSchema = z.object({
  totalStamps: z.number().int().min(2).max(20).default(8),
  rewardName: z.string().trim().min(2).max(120).default('Free Signature Item'),
  autoReset: z.boolean().default(true),
  halfwayRewardEnabled: z.boolean().default(false),
  halfwayRewardName: z.string().trim().max(120).optional().default(''),
});

export const spinPrizeSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1).max(80),
  probabilityWeight: z.number().min(1).max(1000),
  inventory: z.number().int().min(0).nullable().default(null),
  color: z.string().default('#8B5CF6'),
});

export const spinToWinConfigSchema = z.object({
  visitsRequiredPerSpin: z.number().int().min(1).max(20).default(1),
  prizes: z.array(spinPrizeSchema).min(2).max(12),
});

export const pointsThresholdSchema = z.object({
  id: z.string().min(1),
  pointsRequired: z.number().int().min(1),
  rewardName: z.string().trim().min(1).max(120),
});

export const pointsConfigSchema = z.object({
  pointsPerVisit: z.number().int().min(0).default(10),
  pointsPerDollar: z.number().min(0).default(1),
  expirationDays: z.number().int().min(0).nullable().default(null),
  thresholds: z.array(pointsThresholdSchema).min(1),
});

export const levelTierSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  minVisits: z.number().int().min(0),
  benefit: z.string().trim().min(1).max(160),
  color: z.string().default('#06B6D4'),
});

export const levelsConfigSchema = z.object({
  allowDowngrade: z.boolean().default(false),
  tiers: z.array(levelTierSchema).min(2).max(8),
});

export const prepaidConfigSchema = z.object({
  currency: z.string().trim().min(3).max(3).default('INR'),
  topUpBonusPercent: z.number().min(0).max(100).default(10),
  minTopUpCents: z.number().int().min(100).default(1000),
  allowNegativeBalance: z.boolean().default(false),
});

export const membershipConfigSchema = z.object({
  cadence: z.enum(['weekly', 'monthly']).default('monthly'),
  allowanceVisits: z.number().int().min(1).max(100).default(8),
  rolloverEnabled: z.boolean().default(false),
  maxRolloverVisits: z.number().int().min(0).max(50).default(0),
  planLabel: z.string().trim().min(2).max(80).default('VIP Club'),
});

export const visitPackConfigSchema = z.object({
  packSize: z.number().int().min(2).max(100).default(10),
  packPriceCents: z.number().int().min(0).default(5000),
  validityDays: z.number().int().min(1).max(1095).default(180),
  packName: z.string().trim().min(2).max(80).default('10-Visit Bundle'),
});

export const couponConfigSchema = z.object({
  discountType: z.enum(['percentage', 'fixed_cents', 'free_item']).default('percentage'),
  discountValue: z.number().min(0).default(20),
  couponTitle: z.string().trim().min(2).max(120).default('20% Off Next Visit'),
  validityDays: z.number().int().min(1).max(365).default(30),
  singleUse: z.boolean().default(true),
});

export const cardAppearanceSchema = z.object({
  shopName: z.string().trim().min(1).max(100),
  category: z.enum([
    'cafe',
    'barber',
    'bakery',
    'nails',
    'lashes',
    'gym',
    'florist',
    'pet_grooming',
    'custom',
  ]),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  logoUrl: z.string().optional().default(''),
  heroImageUrl: z.string().optional().default(''),
  address: z.string().trim().max(240).optional().default(''),
  contactInfo: z.string().trim().max(160).optional().default(''),
});

export const loyaltyProgramSchema = z.object({
  name: z.string().trim().min(2).max(100),
  cardType: z.enum(CARD_TYPES),
  appearance: cardAppearanceSchema,
  visitCooldownMinutes: z.number().int().min(0).max(1440).default(15),
  stampConfig: stampConfigSchema.optional(),
  spinToWinConfig: spinToWinConfigSchema.optional(),
  pointsConfig: pointsConfigSchema.optional(),
  levelsConfig: levelsConfigSchema.optional(),
  prepaidConfig: prepaidConfigSchema.optional(),
  membershipConfig: membershipConfigSchema.optional(),
  visitPackConfig: visitPackConfigSchema.optional(),
  couponConfig: couponConfigSchema.optional(),
});

export type LoyaltyProgramInput = z.infer<typeof loyaltyProgramSchema>;
export type StampConfig = z.infer<typeof stampConfigSchema>;
export type SpinPrize = z.infer<typeof spinPrizeSchema>;
export type SpinToWinConfig = z.infer<typeof spinToWinConfigSchema>;
export type PointsThreshold = z.infer<typeof pointsThresholdSchema>;
export type PointsConfig = z.infer<typeof pointsConfigSchema>;
export type LevelTier = z.infer<typeof levelTierSchema>;
export type LevelsConfig = z.infer<typeof levelsConfigSchema>;
export type PrepaidConfig = z.infer<typeof prepaidConfigSchema>;
export type MembershipConfig = z.infer<typeof membershipConfigSchema>;
export type VisitPackConfig = z.infer<typeof visitPackConfigSchema>;
export type CouponConfig = z.infer<typeof couponConfigSchema>;

export const SPIN_SLICE_COLORS = [
  '#B8F000',
  '#1C1C1A',
  '#F59E0B',
  '#8B5CF6',
  '#06B6D4',
  '#EC4899',
  '#10B981',
  '#EF4444',
  '#3B82F6',
  '#F97316',
  '#14B8A6',
  '#6366F1',
] as const;

const DEFAULT_SPIN_LABELS = [
  { label: 'Free Coffee', probabilityWeight: 10 },
  { label: '10% Off', probabilityWeight: 30 },
  { label: 'Free Pastry', probabilityWeight: 15 },
  { label: 'Try Again', probabilityWeight: 25 },
  { label: '15% Off', probabilityWeight: 20 },
  { label: 'Bonus Stamp', probabilityWeight: 15 },
  { label: '20% Off', probabilityWeight: 8 },
  { label: 'Free Upgrade', probabilityWeight: 12 },
  { label: '₹50 Off', probabilityWeight: 10 },
  { label: 'Free Add-on', probabilityWeight: 15 },
  { label: '25% Off', probabilityWeight: 5 },
  { label: 'Mystery Gift', probabilityWeight: 5 },
] as const;

export function getDefaultSpinPrizes(count = 6): SpinPrize[] {
  const safeCount = Math.max(2, Math.min(12, Math.round(count)));
  return Array.from({ length: safeCount }, (_, idx) => {
    const template = DEFAULT_SPIN_LABELS[idx % DEFAULT_SPIN_LABELS.length];
    return {
      id: `prize_${idx + 1}`,
      label: template.label,
      probabilityWeight: template.probabilityWeight,
      inventory: null,
      color: SPIN_SLICE_COLORS[idx % SPIN_SLICE_COLORS.length],
    };
  });
}

export function resizeSpinPrizes(existing: SpinPrize[], count: number): SpinPrize[] {
  const safeCount = Math.max(2, Math.min(12, Math.round(count)));
  if (safeCount <= existing.length) {
    return existing.slice(0, safeCount);
  }
  const next = [...existing];
  for (let idx = existing.length; idx < safeCount; idx++) {
    const template = DEFAULT_SPIN_LABELS[idx % DEFAULT_SPIN_LABELS.length];
    next.push({
      id: `prize_${Date.now().toString(36)}_${idx + 1}`,
      label: template.label,
      probabilityWeight: template.probabilityWeight,
      inventory: null,
      color: SPIN_SLICE_COLORS[idx % SPIN_SLICE_COLORS.length],
    });
  }
  return next;
}

export function getDefaultPointsThresholds(): PointsThreshold[] {
  return [
    { id: 't1', pointsRequired: 100, rewardName: '₹50 Off Next Order' },
    { id: 't2', pointsRequired: 250, rewardName: 'Free Signature Item' },
  ];
}

export function getDefaultLevelTiers(): LevelTier[] {
  return [
    { id: 'bronze', name: 'Member', minVisits: 0, benefit: 'Standard rewards', color: '#5F5F59' },
    { id: 'silver', name: 'Silver Regular', minVisits: 5, benefit: '10% off Tuesdays', color: '#06B6D4' },
    { id: 'gold', name: 'Gold VIP', minVisits: 15, benefit: '15% off + birthday gift', color: '#F59E0B' },
  ];
}
