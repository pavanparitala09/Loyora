import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IQRToken extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  locationId?: Types.ObjectId;
  programId?: Types.ObjectId;
  cardId?: Types.ObjectId;
  staffId?: Types.ObjectId;
  purpose: 'counter_checkin' | 'customer_card';
  nonce: string;
  signature: string;
  expiresAt: Date;
  consumedAt?: Date | null;
  consumedByCardId?: Types.ObjectId;
  createdAt: Date;
}

const qrTokenSchema = new Schema<IQRToken>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    programId: { type: Schema.Types.ObjectId, ref: 'LoyaltyProgram' },
    cardId: { type: Schema.Types.ObjectId, ref: 'LoyaltyCard' },
    staffId: { type: Schema.Types.ObjectId, ref: 'Staff' },
    purpose: {
      type: String,
      enum: ['counter_checkin', 'customer_card'],
      required: true,
    },
    nonce: { type: String, required: true, unique: true },
    signature: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
    consumedByCardId: { type: Schema.Types.ObjectId, ref: 'LoyaltyCard' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

qrTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

export const QRToken = mongoose.model<IQRToken>('QRToken', qrTokenSchema);
