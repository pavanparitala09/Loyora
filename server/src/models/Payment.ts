import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IPayment extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  subscriptionId: Types.ObjectId;
  amountCents: number;
  currency: string;
  plan: 'starter' | 'unlimited';
  billingCycle: 'monthly' | 'annual';
  status: 'succeeded' | 'pending' | 'failed' | 'refunded';
  provider: 'sandbox' | 'stripe';
  externalPaymentId: string;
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
    amountCents: { type: Number, required: true },
    currency: { type: String, default: 'USD' },
    plan: { type: String, enum: ['starter', 'unlimited'], required: true },
    billingCycle: { type: String, enum: ['monthly', 'annual'], required: true },
    status: {
      type: String,
      enum: ['succeeded', 'pending', 'failed', 'refunded'],
      default: 'succeeded',
    },
    provider: { type: String, enum: ['sandbox', 'stripe'], default: 'sandbox' },
    externalPaymentId: { type: String, required: true, unique: true },
    invoiceUrl: { type: String },
    paidAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

paymentSchema.index({ businessId: 1, createdAt: -1 });

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
