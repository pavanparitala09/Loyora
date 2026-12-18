import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IReward extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  locationId?: Types.ObjectId;
  programId: Types.ObjectId;
  title: string;
  description?: string;
  imageUrl?: string;
  rewardKind: 'full_card' | 'halfway' | 'points_threshold' | 'spin_prize' | 'birthday' | 'referral' | 'coupon' | 'custom';
  category: 'free_product' | 'free_service' | 'percent_discount' | 'fixed_discount' | 'bogo' | 'free_upgrade' | 'custom';
  stampsRequired?: number;
  pointsCost?: number;
  expiresAt?: Date | null;
  maxRedemptions?: number | null;
  redemptionsCount: number;
  locationIds?: Types.ObjectId[];
  terms?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const rewardSchema = new Schema<IReward>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    programId: { type: Schema.Types.ObjectId, ref: 'LoyaltyProgram', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    imageUrl: { type: String, default: '' },
    rewardKind: {
      type: String,
      enum: [
        'full_card',
        'halfway',
        'points_threshold',
        'spin_prize',
        'birthday',
        'referral',
        'coupon',
        'custom',
      ],
      default: 'full_card',
    },
    category: {
      type: String,
      enum: [
        'free_product',
        'free_service',
        'percent_discount',
        'fixed_discount',
        'bogo',
        'free_upgrade',
        'custom',
      ],
      default: 'free_product',
    },
    stampsRequired: { type: Number },
    pointsCost: { type: Number },
    expiresAt: { type: Date, default: null },
    maxRedemptions: { type: Number, default: null },
    redemptionsCount: { type: Number, default: 0 },
    locationIds: [{ type: Schema.Types.ObjectId, ref: 'Location' }],
    terms: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Reward = mongoose.model<IReward>('Reward', rewardSchema);
