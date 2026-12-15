import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ILocation extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  name: string;
  slug: string;
  address: string;
  city?: string;
  country?: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
  openingHours?: Record<string, string>;
  nearbyAlertMessage?: string;
  isPrimary: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const locationSchema = new Schema<ILocation>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, trim: true },
    country: { type: String, trim: true },
    coordinates: {
      lat: { type: Number },
      lng: { type: Number },
    },
    openingHours: { type: Schema.Types.Mixed, default: {} },
    nearbyAlertMessage: {
      type: String,
      default: 'You are near our shop! Tap to view your loyalty card.',
    },
    isPrimary: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

locationSchema.index({ businessId: 1, slug: 1 }, { unique: true });

export const Location = mongoose.model<ILocation>('Location', locationSchema);
