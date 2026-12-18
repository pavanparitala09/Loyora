import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { BusinessCategory, CardType } from '@fourthvisit/shared';

export interface ILoyaltyProgram extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  name: string;
  description?: string;
  cardType: CardType;
  status: 'active' | 'paused' | 'draft';
  isActive: boolean;
  isDefault: boolean;
  startDate?: Date | null;
  endDate?: Date | null;
  visitCooldownMinutes: number;
  rules?: {
    stampsPerVisit: number;
    spendRuleEnabled: boolean;
    spendPerStampCents: number;
    minPurchaseCents: number;
    maxStampsPerTx: number;
    allowMultiplePerDay: boolean;
    allowEventStacking: boolean;
    stampExpirationDays: number | null;
    eligibility: 'all' | 'new' | 'regular';
  };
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
    prizes: Array<{
      id: string;
      label: string;
      probabilityWeight: number;
      inventory: number | null;
      color: string;
    }>;
  };
  pointsConfig?: {
    pointsPerVisit: number;
    pointsPerDollar: number;
    expirationDays: number | null;
    thresholds: Array<{
      id: string;
      pointsRequired: number;
      rewardName: string;
    }>;
  };
  levelsConfig?: {
    allowDowngrade: boolean;
    tiers: Array<{
      id: string;
      name: string;
      minVisits: number;
      benefit: string;
      color: string;
    }>;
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
  createdAt: Date;
  updatedAt: Date;
}

const loyaltyProgramSchema = new Schema<ILoyaltyProgram>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    cardType: {
      type: String,
      enum: [
        'stamp',
        'spin_to_win',
        'points',
        'levels',
        'prepaid',
        'membership',
        'visit_pack',
        'coupon',
      ],
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'paused', 'draft'],
      default: 'active',
    },
    isActive: { type: Boolean, default: true },
    isDefault: { type: Boolean, default: false },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    visitCooldownMinutes: { type: Number, default: 15 },
    rules: {
      stampsPerVisit: { type: Number, default: 1 },
      spendRuleEnabled: { type: Boolean, default: false },
      spendPerStampCents: { type: Number, default: 1000 },
      minPurchaseCents: { type: Number, default: 0 },
      maxStampsPerTx: { type: Number, default: 5 },
      allowMultiplePerDay: { type: Boolean, default: true },
      allowEventStacking: { type: Boolean, default: true },
      stampExpirationDays: { type: Number, default: null },
      eligibility: { type: String, enum: ['all', 'new', 'regular'], default: 'all' },
    },
    appearance: {
      shopName: { type: String, required: true },
      category: { type: String, default: 'cafe' },
      primaryColor: { type: String, default: '#1E1B4B' },
      secondaryColor: { type: String, default: '#8B5CF6' },
      logoUrl: { type: String, default: '' },
      heroImageUrl: { type: String, default: '' },
      address: { type: String, default: '' },
      contactInfo: { type: String, default: '' },
    },
    stampConfig: { type: Schema.Types.Mixed },
    spinToWinConfig: { type: Schema.Types.Mixed },
    pointsConfig: { type: Schema.Types.Mixed },
    levelsConfig: { type: Schema.Types.Mixed },
    prepaidConfig: { type: Schema.Types.Mixed },
    membershipConfig: { type: Schema.Types.Mixed },
    visitPackConfig: { type: Schema.Types.Mixed },
    couponConfig: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

loyaltyProgramSchema.index({ businessId: 1, isActive: 1 });
loyaltyProgramSchema.index({ businessId: 1, cardType: 1 });

export const LoyaltyProgram = mongoose.model<ILoyaltyProgram>(
  'LoyaltyProgram',
  loyaltyProgramSchema,
);
