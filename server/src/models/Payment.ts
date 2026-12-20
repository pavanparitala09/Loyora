import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IPayment extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  subscriptionId: Types.ObjectId;
  premiumRequestId?: Types.ObjectId;
  amountCents: number;
  amountInr: number;
  currency: string;
  plan: 'three_month' | 'twelve_month' | 'starter' | 'unlimited';
  billingCycle: 'three_month' | 'twelve_month' | 'monthly' | 'annual';
  status: 'succeeded' | 'pending' | 'failed' | 'refunded';
  provider: 'manual_verified' | 'sandbox' | 'stripe';
  externalPaymentId: string;
  paymentReference?: string;
  adminNote?: string;
  proofStorageKey?: string;
  proofFileName?: string;
  proofMimeType?: string;
  proofSizeBytes?: number;
  verifiedByUserId?: Types.ObjectId;
  verifiedAt?: Date;
  approvedAt?: Date;
  invoiceUrl?: string;
  paidAt?: Date;
  createdAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    subscriptionId: {
      type: Schema.Types.ObjectId,
      ref: 'Subscription',
      required: true,
      index: true,
    },
    premiumRequestId: {
      type: Schema.Types.ObjectId,
      ref: 'PremiumRequest',
      unique: true,
      sparse: true,
    },
    amountCents: { type: Number, required: true },
    amountInr: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },
    plan: {
      type: String,
      enum: ['three_month', 'twelve_month', 'starter', 'unlimited'],
      required: true,
    },
    billingCycle: {
      type: String,
      enum: ['three_month', 'twelve_month', 'monthly', 'annual'],
      required: true,
    },
    status: {
      type: String,
      enum: ['succeeded', 'pending', 'failed', 'refunded'],
      default: 'succeeded',
    },
    provider: {
      type: String,
      enum: ['manual_verified', 'sandbox', 'stripe'],
      default: 'manual_verified',
    },
    externalPaymentId: { type: String, required: true, unique: true },
    paymentReference: { type: String, default: '' },
    adminNote: { type: String, default: '' },
    proofStorageKey: { type: String, default: '' },
    proofFileName: { type: String, default: '' },
    proofMimeType: { type: String, default: '' },
    proofSizeBytes: { type: Number, default: 0 },
    verifiedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    approvedAt: { type: Date },
    invoiceUrl: { type: String },
    paidAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

paymentSchema.index({ businessId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
