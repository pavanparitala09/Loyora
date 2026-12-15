import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IReward extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  programId: Types.ObjectId;
  title: string;
  description?: string;
  rewardKind: 'full_card' | 'halfway' | 'points_threshold' | 'spin_prize' | 'birthday' | 'referral' | 'coupon';
  pointsCost?: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const rewardSchema = new Schema<IReward>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    programId: { type: Schema.Types.ObjectId, ref: 'LoyaltyProgram', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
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
      ],
      default: 'full_card',
    },
    pointsCost: { type: Number },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Reward = mongoose.model<IReward>('Reward', rewardSchema);
