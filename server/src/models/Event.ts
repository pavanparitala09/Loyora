import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type {
  EventEligibleGroup,
  EventOtherRewardKind,
  EventRewardMode,
  EventStatus,
  EventVisibility,
} from '@fourthvisit/shared';

export interface IEvent extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  locationIds: Types.ObjectId[];
  programId?: Types.ObjectId;
  createdByUserId?: Types.ObjectId;
  name: string;
  description?: string;
  bannerUrl?: string;
  startAt: Date;
  endAt: Date;
  timezone: string;
  rewardMode: EventRewardMode;
  normalStamps: number;
  bonusStamps: number;
  otherReward?: {
    kind: EventOtherRewardKind;
    title: string;
    pointsValue?: number;
    discountText?: string;
  };
  maxParticipants: number | null;
  perCustomerLimit: number;
  eligibleGroup: EventEligibleGroup;
  visibility: EventVisibility;
  status: EventStatus;
  qrToken: string;
  participantsCount: number;
  newCustomersCount: number;
  stampsAwardedTotal: number;
  pointsAwardedTotal: number;
  rewardsUnlockedTotal: number;
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<IEvent>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    locationIds: [{ type: Schema.Types.ObjectId, ref: 'Location' }],
    programId: { type: Schema.Types.ObjectId, ref: 'LoyaltyProgram' },
    createdByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    bannerUrl: { type: String, trim: true, default: '' },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, required: true, index: true },
    timezone: { type: String, default: 'America/New_York' },
    rewardMode: {
      type: String,
      enum: ['bonus_stack', 'replace_normal', 'other'],
      default: 'bonus_stack',
    },
    normalStamps: { type: Number, default: 1, min: 0 },
    bonusStamps: { type: Number, default: 2, min: 0 },
    otherReward: {
      kind: {
        type: String,
        enum: [
          'bonus_points',
          'double_points',
          'free_reward',
          'discount_coupon',
          'special_offer',
          'custom',
        ],
      },
      title: { type: String, trim: true },
      pointsValue: { type: Number },
      discountText: { type: String, trim: true },
    },
    maxParticipants: { type: Number, default: null },
    perCustomerLimit: { type: Number, default: 1, min: 1 },
    eligibleGroup: {
      type: String,
      enum: ['all', 'new', 'regular', 'loyal'],
      default: 'all',
    },
    visibility: {
      type: String,
      enum: ['public', 'members_only', 'private_qr'],
      default: 'public',
    },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'live', 'paused', 'completed', 'cancelled'],
      default: 'scheduled',
      index: true,
    },
    qrToken: { type: String, required: true, unique: true },
    participantsCount: { type: Number, default: 0 },
    newCustomersCount: { type: Number, default: 0 },
    stampsAwardedTotal: { type: Number, default: 0 },
    pointsAwardedTotal: { type: Number, default: 0 },
    rewardsUnlockedTotal: { type: Number, default: 0 },
  },
  { timestamps: true },
);

eventSchema.index({ businessId: 1, status: 1, startAt: -1 });

export const Event = mongoose.model<IEvent>('Event', eventSchema);
