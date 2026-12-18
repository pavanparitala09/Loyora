import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { EventRewardMode } from '@fourthvisit/shared';

export interface IEventCheckin extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  eventId: Types.ObjectId;
  locationId?: Types.ObjectId;
  programId: Types.ObjectId;
  customerId: Types.ObjectId;
  cardId: Types.ObjectId;
  staffId?: Types.ObjectId;
  isNewCustomer: boolean;
  rewardMode: EventRewardMode;
  stampsAwarded: number;
  pointsAwarded: number;
  rewardSummary: string;
  rewardRedemptionId?: Types.ObjectId;
  attemptNumber: number;
  checkedInAt: Date;
  createdAt: Date;
}

const eventCheckinSchema = new Schema<IEventCheckin>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    programId: { type: Schema.Types.ObjectId, ref: 'LoyaltyProgram', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    cardId: { type: Schema.Types.ObjectId, ref: 'LoyaltyCard', required: true },
    staffId: { type: Schema.Types.ObjectId, ref: 'Staff' },
    isNewCustomer: { type: Boolean, default: false },
    rewardMode: {
      type: String,
      enum: ['bonus_stack', 'replace_normal', 'other'],
      required: true,
    },
    stampsAwarded: { type: Number, default: 0 },
    pointsAwarded: { type: Number, default: 0 },
    rewardSummary: { type: String, required: true },
    rewardRedemptionId: { type: Schema.Types.ObjectId, ref: 'RewardRedemption' },
    attemptNumber: { type: Number, required: true, default: 1, min: 1 },
    checkedInAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Atomic uniqueness guard: prevents concurrent requests from claiming the same attemptNumber twice
eventCheckinSchema.index({ eventId: 1, customerId: 1, attemptNumber: 1 }, { unique: true });
eventCheckinSchema.index({ businessId: 1, checkedInAt: -1 });

export const EventCheckin = mongoose.model<IEventCheckin>('EventCheckin', eventCheckinSchema);
