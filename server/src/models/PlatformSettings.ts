import mongoose, { Schema, type Document } from 'mongoose';

export interface IPlatformSettings extends Document {
  key: string;
  platformName: string;
  supportEmail: string;
  upiId: string;
  paymentInstructions: string;
  freePlanMaxCards: number;
  freePlanMaxStamps: number;
  threeMonthPriceInr: number;
  twelveMonthPriceInr: number;
  maintenanceMode: boolean;
  updatedAt: Date;
}

const platformSettingsSchema = new Schema<IPlatformSettings>(
  {
    key: { type: String, unique: true, default: 'global' },
    platformName: { type: String, default: 'Loyora' },
    supportEmail: { type: String, default: 'pavankumarparitala2580@gmail.com' },
    upiId: { type: String, default: '' },
    paymentInstructions: {
      type: String,
      default: 'Pay via UPI / bank transfer and submit your UTR / transaction reference ID for admin verification.',
    },
    freePlanMaxCards: { type: Number, default: 1 },
    freePlanMaxStamps: { type: Number, default: 100 },
    threeMonthPriceInr: { type: Number, default: 999 },
    twelveMonthPriceInr: { type: Number, default: 2999 },
    maintenanceMode: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const PlatformSettings = mongoose.model<IPlatformSettings>(
  'PlatformSettings',
  platformSettingsSchema,
);
