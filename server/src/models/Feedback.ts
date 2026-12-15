import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IFeedback extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  customerId: Types.ObjectId;
  cardId?: Types.ObjectId;
  rating: number;
  comment?: string;
  routedToGoogleReview: boolean;
  resolved: boolean;
  createdAt: Date;
}

const feedbackSchema = new Schema<IFeedback>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    cardId: { type: Schema.Types.ObjectId, ref: 'LoyaltyCard' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true },
    routedToGoogleReview: { type: Boolean, default: false },
    resolved: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

feedbackSchema.index({ businessId: 1, createdAt: -1 });

export const Feedback = mongoose.model<IFeedback>('Feedback', feedbackSchema);
