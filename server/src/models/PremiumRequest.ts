import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IPremiumRequest extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  ownerUserId: Types.ObjectId;
  plan: 'three_month' | 'twelve_month';
  amountInr: number;
  paymentReference: string;
  paymentNote?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  proofStorageKey?: string;
  proofFileName?: string;
  proofMimeType?: string;
  proofSizeBytes?: number;
  reviewedByUserId?: Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const premiumRequestSchema = new Schema<IPremiumRequest>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: String, enum: ['three_month', 'twelve_month'], required: true },
    amountInr: { type: Number, required: true },
    paymentReference: { type: String, required: true, trim: true },
    paymentNote: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    adminNote: { type: String, trim: true, default: '' },
    proofStorageKey: { type: String, default: '' },
    proofFileName: { type: String, default: '' },
    proofMimeType: { type: String, default: '' },
    proofSizeBytes: { type: Number, default: 0 },
    reviewedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
  },
  { timestamps: true },
);

premiumRequestSchema.index({ status: 1, createdAt: -1 });
premiumRequestSchema.index({ businessId: 1, createdAt: -1 });

export const PremiumRequest = mongoose.model<IPremiumRequest>(
  'PremiumRequest',
  premiumRequestSchema,
);
