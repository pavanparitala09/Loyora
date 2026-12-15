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
    subtitle: 'Earn points per dollar or visit with multi-tier reward thresholds',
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
  currency: z.string().trim().min(3).max(3).default('USD'),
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
