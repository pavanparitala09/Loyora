import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type NotificationCategory =
  | 'customer_joined'
  | 'event_live'
  | 'event_limit'
  | 'event_checkin'
  | 'stamp_awarded'
  | 'reward_unlocked'
  | 'reward_redeemed'
  | 'campaign_done'
  | 'staff_activity'
  | 'billing'
  | 'birthday'
  | 'support';

export interface INotification extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  recipientType: 'owner' | 'customer';
  recipientUserId?: Types.ObjectId;
  customerId?: Types.ObjectId;
  category: NotificationCategory;
  title: string;
  body: string;
  linkUrl?: string;
  channel: 'in_app' | 'email' | 'sms' | 'push';
  readAt?: Date | null;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    recipientType: {
      type: String,
      enum: ['owner', 'customer'],
      required: true,
      index: true,
    },
    recipientUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', index: true },
    category: {
      type: String,
      enum: [
        'customer_joined',
        'event_live',
        'event_limit',
        'event_checkin',
        'stamp_awarded',
        'reward_unlocked',
        'reward_redeemed',
        'campaign_done',
        'staff_activity',
        'billing',
        'birthday',
        'support',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    linkUrl: { type: String, trim: true },
    channel: {
      type: String,
      enum: ['in_app', 'email', 'sms', 'push'],
      default: 'in_app',
    },
    readAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

notificationSchema.index({ businessId: 1, recipientType: 1, createdAt: -1 });
notificationSchema.index({ businessId: 1, readAt: 1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
