import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISubscription extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  plan: 'free' | 'starter' | 'unlimited';
  billingCycle: 'monthly' | 'annual';
  status: 'active' | 'past_due' | 'canceled' | 'trial_exhausted';
  freeStampAllowance: number;
  freeStampsUsed: number;
  monthlyStampCount: number;
  monthlyStampResetAt: Date;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  externalCustomerId?: string;
  externalSubscriptionId?: string;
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
      enum: ['free', 'starter', 'unlimited'],
      default: 'free',
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'annual'],
      default: 'monthly',
    },
    status: {
      type: String,
      enum: ['active', 'past_due', 'canceled', 'trial_exhausted'],
      default: 'active',
    },
    freeStampAllowance: { type: Number, default: 100 },
    freeStampsUsed: { type: Number, default: 0 },
    monthlyStampCount: { type: Number, default: 0 },
    monthlyStampResetAt: { type: Date, default: Date.now },
    currentPeriodStart: { type: Date, default: Date.now },
    currentPeriodEnd: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    externalCustomerId: { type: String },
    externalSubscriptionId: { type: String },
  },
  { timestamps: true },
);

export const Subscription = mongoose.model<ISubscription>('Subscription', subscriptionSchema);
