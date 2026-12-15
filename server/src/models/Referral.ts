import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IReferral extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  referrerCustomerId: Types.ObjectId;
  referredCustomerId: Types.ObjectId;
  referralCodeUsed: string;
  status: 'pending' | 'qualified' | 'rewarded' | 'capped';
  referrerRewardApplied: boolean;
  referredRewardApplied: boolean;
  qualifiedAt?: Date;
  createdAt: Date;
}

const referralSchema = new Schema<IReferral>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    referrerCustomerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    referredCustomerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      unique: true,
    },
    referralCodeUsed: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'qualified', 'rewarded', 'capped'],
      default: 'pending',
    },
    referrerRewardApplied: { type: Boolean, default: false },
    referredRewardApplied: { type: Boolean, default: false },
    qualifiedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

referralSchema.index({ businessId: 1, referrerCustomerId: 1 });

export const Referral = mongoose.model<IReferral>('Referral', referralSchema);
