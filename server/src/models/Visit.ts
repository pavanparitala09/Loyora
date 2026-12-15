import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IVisit extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  locationId?: Types.ObjectId;
  programId: Types.ObjectId;
  customerId: Types.ObjectId;
  cardId: Types.ObjectId;
  staffId?: Types.ObjectId;
  qrTokenId?: Types.ObjectId;
  idempotencyKey?: string;
  amountSpentCents: number;
  source: 'counter_qr' | 'staff_scan' | 'manual';
  createdAt: Date;
}

const visitSchema = new Schema<IVisit>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location', index: true },
    programId: { type: Schema.Types.ObjectId, ref: 'LoyaltyProgram', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    cardId: { type: Schema.Types.ObjectId, ref: 'LoyaltyCard', required: true, index: true },
    staffId: { type: Schema.Types.ObjectId, ref: 'Staff', index: true },
    qrTokenId: { type: Schema.Types.ObjectId, ref: 'QRToken' },
    idempotencyKey: { type: String },
    amountSpentCents: { type: Number, default: 0 },
    source: {
      type: String,
      enum: ['counter_qr', 'staff_scan', 'manual'],
      default: 'staff_scan',
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

visitSchema.index({ businessId: 1, createdAt: -1 });
visitSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  },
);

export const Visit = mongoose.model<IVisit>('Visit', visitSchema);
