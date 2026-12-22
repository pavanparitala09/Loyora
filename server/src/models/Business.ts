import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { BusinessCategory } from '@fourthvisit/shared';

export interface IBusiness extends Document {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  name: string;
  slug: string;
  category: BusinessCategory;
  description?: string;
  logoUrl?: string;
  websiteUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  timezone: string;
  currency: string;
  averageTicketCents: number;
  googleReviewUrl?: string;
  googleReviewThresholdVisits: number;
  quietHours: {
    enabled: boolean;
    startHour: number;
    endHour: number;
    maxMessagesPerWeek: number;
  };
  referralConfig?: {
    enabled: boolean;
    referrerRewardText: string;
    referredRewardText: string;
    minVisitsToQualify: number;
    maxReferralsPerCustomer: number | null;
    expirationDays: number | null;
  };
  notificationPrefs?: {
    ownerEmailAlerts: boolean;
    ownerInAppAlerts: boolean;
    customerEmailAlerts: boolean;
    postVisitFeedbackPrompt: boolean;
  };
  onboardingCompleted: boolean;
  isActive: boolean;
  status: 'active' | 'suspended';
  suspendedReason?: string;
  suspendedAt?: Date;
  reactivatedReason?: string;
  reactivatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const businessSchema = new Schema<IBusiness>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: {
      type: String,
      enum: [
        'cafe',
        'barber',
        'bakery',
        'nails',
        'lashes',
        'gym',
        'florist',
        'pet_grooming',
        'custom',
      ],
      default: 'cafe',
    },
    description: { type: String, trim: true },
    logoUrl: { type: String, default: '' },
    websiteUrl: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    contactPhone: { type: String, default: '' },
    timezone: { type: String, default: 'America/New_York' },
    currency: { type: String, default: 'INR' },
    averageTicketCents: { type: Number, default: 10000 },
    googleReviewUrl: { type: String, default: '' },
    googleReviewThresholdVisits: { type: Number, default: 3 },
    quietHours: {
      enabled: { type: Boolean, default: true },
      startHour: { type: Number, default: 21 },
      endHour: { type: Number, default: 8 },
      maxMessagesPerWeek: { type: Number, default: 2 },
    },
    referralConfig: {
      enabled: { type: Boolean, default: true },
      referrerRewardText: { type: String, default: '1 Bonus Stamp' },
      referredRewardText: { type: String, default: '1 Welcome Stamp' },
      minVisitsToQualify: { type: Number, default: 1 },
      maxReferralsPerCustomer: { type: Number, default: 25 },
      expirationDays: { type: Number, default: 90 },
    },
    notificationPrefs: {
      ownerEmailAlerts: { type: Boolean, default: true },
      ownerInAppAlerts: { type: Boolean, default: true },
      customerEmailAlerts: { type: Boolean, default: true },
      postVisitFeedbackPrompt: { type: Boolean, default: true },
    },
    onboardingCompleted: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
      index: true,
    },
    suspendedReason: { type: String, default: '' },
    suspendedAt: { type: Date },
    reactivatedReason: { type: String, default: '' },
    reactivatedAt: { type: Date },
  },
  { timestamps: true },
);

export const Business = mongoose.model<IBusiness>('Business', businessSchema);
