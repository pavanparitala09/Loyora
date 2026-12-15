import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IDesignRequest extends Document {
  _id: Types.ObjectId;
  shopName: string;
  ownerName: string;
  email: string;
  category: string;
  logoUrl?: string;
  instagramHandle?: string;
  photoUrls: string[];
  desiredReward: string;
  designInstructions?: string;
  websiteUrl?: string;
  consentGiven: boolean;
  status: 'new' | 'in_progress' | 'delivered' | 'archived';
  adminNotes?: string;
  reviewedByUserId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const designRequestSchema = new Schema<IDesignRequest>(
  {
    shopName: { type: String, required: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    category: { type: String, required: true, trim: true },
    logoUrl: { type: String, default: '' },
    instagramHandle: { type: String, trim: true },
    photoUrls: { type: [String], default: [] },
    desiredReward: { type: String, required: true, trim: true },
    designInstructions: { type: String, trim: true },
    websiteUrl: { type: String, trim: true },
    consentGiven: { type: Boolean, required: true },
    status: {
      type: String,
      enum: ['new', 'in_progress', 'delivered', 'archived'],
      default: 'new',
    },
    adminNotes: { type: String },
    reviewedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

designRequestSchema.index({ status: 1, createdAt: -1 });

export const DesignRequest = mongoose.model<IDesignRequest>('DesignRequest', designRequestSchema);
