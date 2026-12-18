import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ICustomer extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  locationId?: Types.ObjectId;
  firstName: string;
  email?: string;
  whatsapp?: string;
  birthdayMonth?: number;
  birthdayDay?: number;
  privacyConsentAt: Date;
  referralCode: string;
  referredByCustomerId?: Types.ObjectId;
  totalVisits: number;
  totalSpentCents: number;
  averageVisitIntervalDays?: number;
  lastVisitAt?: Date;
  segment: 'new' | 'regular' | 'at_risk' | 'lapsed';
  recoveredFromWinBack: boolean;
  recoveredRevenueCents: number;
  internalNotes?: string;
  status: 'active' | 'suspended' | 'deletion_requested' | 'deleted';
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    firstName: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    whatsapp: { type: String, trim: true },
    birthdayMonth: { type: Number, min: 1, max: 12 },
    birthdayDay: { type: Number, min: 1, max: 31 },
    privacyConsentAt: { type: Date, required: true, default: Date.now },
    referralCode: { type: String, required: true, unique: true },
    referredByCustomerId: { type: Schema.Types.ObjectId, ref: 'Customer' },
    totalVisits: { type: Number, default: 0 },
    totalSpentCents: { type: Number, default: 0 },
    averageVisitIntervalDays: { type: Number },
    lastVisitAt: { type: Date },
    segment: {
      type: String,
      enum: ['new', 'regular', 'at_risk', 'lapsed'],
      default: 'new',
    },
    recoveredFromWinBack: { type: Boolean, default: false },
    recoveredRevenueCents: { type: Number, default: 0 },
    internalNotes: { type: String, default: '' },
    status: {
      type: String,
      enum: ['active', 'suspended', 'deletion_requested', 'deleted'],
      default: 'active',
    },
  },
  { timestamps: true },
);

customerSchema.index({ businessId: 1, createdAt: -1 });
customerSchema.index({ businessId: 1, segment: 1 });
customerSchema.index({ businessId: 1, email: 1 });
customerSchema.index({ businessId: 1, whatsapp: 1 });

export const Customer = mongoose.model<ICustomer>('Customer', customerSchema);
