import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IPointTransaction extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  locationId?: Types.ObjectId;
  programId: Types.ObjectId;
  customerId: Types.ObjectId;
  cardId: Types.ObjectId;
  staffId?: Types.ObjectId;
  kind: 'points' | 'prepaid_cents' | 'visit_pack' | 'membership' | 'spin' | 'coupon';
  delta: number;
  balanceAfter: number;
  type: 'earn' | 'topup' | 'bonus' | 'redeem' | 'deduct' | 'refund' | 'expire' | 'adjustment';
  expiresAt?: Date;
  note?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const pointTransactionSchema = new Schema<IPointTransaction>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    programId: { type: Schema.Types.ObjectId, ref: 'LoyaltyProgram', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    cardId: { type: Schema.Types.ObjectId, ref: 'LoyaltyCard', required: true, index: true },
    staffId: { type: Schema.Types.ObjectId, ref: 'Staff' },
    kind: {
      type: String,
      enum: ['points', 'prepaid_cents', 'visit_pack', 'membership', 'spin', 'coupon'],
      default: 'points',
    },
    delta: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    type: {
      type: String,
      enum: ['earn', 'topup', 'bonus', 'redeem', 'deduct', 'refund', 'expire', 'adjustment'],
      required: true,
    },
    expiresAt: { type: Date },
    note: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

pointTransactionSchema.index({ businessId: 1, cardId: 1, createdAt: -1 });

export const PointTransaction = mongoose.model<IPointTransaction>(
  'PointTransaction',
  pointTransactionSchema,
);
