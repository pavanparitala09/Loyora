import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { CardType } from '@fourthvisit/shared';

export interface ILoyaltyCard extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  locationId?: Types.ObjectId;
  programId: Types.ObjectId;
  customerId: Types.ObjectId;
  cardType: CardType;
  publicToken: string;
  serialNumber: string;
  status: 'active' | 'redeemed' | 'expired' | 'suspended' | 'deleted';

  // Stamp card state
  currentStamps: number;
  lifetimeStamps: number;
  halfwayRewardClaimed: boolean;

  // Spin-to-win state
  spinCredits: number;
  visitsTowardSpin: number;

  // Points state
  pointsBalance: number;
  lifetimePoints: number;

  // Levels state
  currentTierId?: string;
  currentTierName?: string;

  // Prepaid state
  prepaidBalanceCents: number;

  // Membership state
  membershipVisitsRemaining: number;
  membershipPeriodStart?: Date;
  membershipPeriodEnd?: Date;

  // Visit pack state
  visitPackRemaining: number;
  visitPackExpiresAt?: Date;

  // Coupon state
  couponRedeemedAt?: Date;
  couponExpiresAt?: Date;

  // Wallet metadata
  appleWalletRegisteredDevices: Array<{
    deviceLibraryIdentifier: string;
    pushToken: string;
    registeredAt: Date;
  }>;
  googleWalletObjectId?: string;

  lastActivityAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const loyaltyCardSchema = new Schema<ILoyaltyCard>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    programId: {
      type: Schema.Types.ObjectId,
      ref: 'LoyaltyProgram',
      required: true,
      index: true,
    },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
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
    publicToken: { type: String, required: true, unique: true },
    serialNumber: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ['active', 'redeemed', 'expired', 'suspended', 'deleted'],
      default: 'active',
    },
    currentStamps: { type: Number, default: 0 },
    lifetimeStamps: { type: Number, default: 0 },
    halfwayRewardClaimed: { type: Boolean, default: false },
    spinCredits: { type: Number, default: 0 },
    visitsTowardSpin: { type: Number, default: 0 },
    pointsBalance: { type: Number, default: 0 },
    lifetimePoints: { type: Number, default: 0 },
    currentTierId: { type: String },
    currentTierName: { type: String },
    prepaidBalanceCents: { type: Number, default: 0 },
    membershipVisitsRemaining: { type: Number, default: 0 },
    membershipPeriodStart: { type: Date },
    membershipPeriodEnd: { type: Date },
    visitPackRemaining: { type: Number, default: 0 },
    visitPackExpiresAt: { type: Date },
    couponRedeemedAt: { type: Date },
    couponExpiresAt: { type: Date },
    appleWalletRegisteredDevices: {
      type: [
        {
          deviceLibraryIdentifier: { type: String, required: true },
          pushToken: { type: String, required: true },
          registeredAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    googleWalletObjectId: { type: String },
    lastActivityAt: { type: Date },
  },
  { timestamps: true },
);

loyaltyCardSchema.index({ businessId: 1, customerId: 1 });
loyaltyCardSchema.index({ businessId: 1, programId: 1, status: 1 });

export const LoyaltyCard = mongoose.model<ILoyaltyCard>('LoyaltyCard', loyaltyCardSchema);
