import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type SubscriptionPlanId = 'free' | 'three_month' | 'twelve_month' | 'starter' | 'unlimited';
export type SubscriptionStatusId =
  | 'active'
  | 'expired'
  | 'past_due'
  | 'canceled'
  | 'trial_exhausted';

export interface ISubscription extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  plan: SubscriptionPlanId;
  billingCycle: 'free' | 'three_month' | 'twelve_month' | 'monthly' | 'annual';
  status: SubscriptionStatusId;
  maxLoyaltyCards: number | null;
  pendingCardCreations: number;
  pendingCardReservations: Array<{
    token: string;
    expiresAt: Date;
  }>;
  freeStampAllowance: number;
  freeStampsUsed: number;
  monthlyStampCount: number;
  monthlyStampResetAt: Date;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  externalCustomerId?: string;
  externalSubscriptionId?: string;
  history: Array<{
    plan: SubscriptionPlanId;
    status: SubscriptionStatusId;
    startedAt: Date;
    endedAt: Date;
    amountInr: number;
    note?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<ISubscription>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      unique: true,
      index: true,
    },
    plan: {
      type: String,
      enum: ['free', 'three_month', 'twelve_month', 'starter', 'unlimited'],
      default: 'free',
    },
    billingCycle: {
      type: String,
      enum: ['free', 'three_month', 'twelve_month', 'monthly', 'annual'],
      default: 'free',
    },
    status: {
      type: String,
      enum: ['active', 'expired', 'past_due', 'canceled', 'trial_exhausted'],
      default: 'active',
    },
    maxLoyaltyCards: { type: Number, default: 1 },
    pendingCardCreations: { type: Number, default: 0 },
    pendingCardReservations: {
      type: [
        {
          token: { type: String, required: true },
          expiresAt: { type: Date, required: true },
        },
      ],
      default: [],
    },
    freeStampAllowance: { type: Number, default: 100 },
    freeStampsUsed: { type: Number, default: 0 },
    monthlyStampCount: { type: Number, default: 0 },
    monthlyStampResetAt: { type: Date, default: Date.now },
    currentPeriodStart: { type: Date, default: Date.now },
    currentPeriodEnd: {
      type: Date,
      default: () => new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000),
    },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    externalCustomerId: { type: String },
    externalSubscriptionId: { type: String },
    history: {
      type: [
        {
          plan: { type: String, required: true },
          status: { type: String, required: true },
          startedAt: { type: Date, required: true },
          endedAt: { type: Date, required: true },
          amountInr: { type: Number, default: 0 },
          note: { type: String, default: '' },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export const Subscription = mongoose.model<ISubscription>('Subscription', subscriptionSchema);
