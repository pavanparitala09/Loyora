import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IStampTransaction extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  locationId?: Types.ObjectId;
  programId: Types.ObjectId;
  customerId: Types.ObjectId;
  cardId: Types.ObjectId;
  staffId?: Types.ObjectId;
  visitId?: Types.ObjectId;
  delta: number;
  balanceAfter: number;
  type: 'earn' | 'redeem_reset' | 'bonus_halfway' | 'bonus_referral' | 'adjustment';
  note?: string;
  createdAt: Date;
}

const stampTransactionSchema = new Schema<IStampTransaction>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    programId: { type: Schema.Types.ObjectId, ref: 'LoyaltyProgram', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    cardId: { type: Schema.Types.ObjectId, ref: 'LoyaltyCard', required: true, index: true },
    staffId: { type: Schema.Types.ObjectId, ref: 'Staff', index: true },
    visitId: { type: Schema.Types.ObjectId, ref: 'Visit' },
    delta: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    type: {
      type: String,
      enum: ['earn', 'redeem_reset', 'bonus_halfway', 'bonus_referral', 'adjustment'],
      default: 'earn',
    },
    note: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

stampTransactionSchema.index({ businessId: 1, createdAt: -1 });

export const StampTransaction = mongoose.model<IStampTransaction>(
  'StampTransaction',
  stampTransactionSchema,
);
