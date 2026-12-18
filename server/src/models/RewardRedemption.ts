import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IRewardRedemption extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  locationId?: Types.ObjectId;
  programId: Types.ObjectId;
  rewardId?: Types.ObjectId;
  customerId: Types.ObjectId;
  cardId: Types.ObjectId;
  staffId?: Types.ObjectId;
  rewardTitle: string;
  redemptionCode: string;
  qrToken?: string;
  expiresAt?: Date | null;
  pointsSpent: number;
  stampsSpent: number;
  status: 'issued' | 'redeemed' | 'cancelled';
  redeemedAt: Date;
  createdAt: Date;
}

const rewardRedemptionSchema = new Schema<IRewardRedemption>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    programId: { type: Schema.Types.ObjectId, ref: 'LoyaltyProgram', required: true },
    rewardId: { type: Schema.Types.ObjectId, ref: 'Reward' },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    cardId: { type: Schema.Types.ObjectId, ref: 'LoyaltyCard', required: true, index: true },
    staffId: { type: Schema.Types.ObjectId, ref: 'Staff' },
    rewardTitle: { type: String, required: true },
    redemptionCode: { type: String, required: true, unique: true },
    qrToken: { type: String, unique: true, sparse: true },
    expiresAt: { type: Date, default: null },
    pointsSpent: { type: Number, default: 0 },
    stampsSpent: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['issued', 'redeemed', 'cancelled'],
      default: 'redeemed',
    },
    redeemedAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

rewardRedemptionSchema.index({ businessId: 1, redeemedAt: -1 });

export const RewardRedemption = mongoose.model<IRewardRedemption>(
  'RewardRedemption',
  rewardRedemptionSchema,
);
