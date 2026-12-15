import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ICampaign extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  name: string;
  type: 'broadcast' | 'win_back' | 'birthday' | 'review_request';
  audience: 'all' | 'regulars' | 'close_to_reward' | 'inactive';
  channel: 'wallet_lockscreen' | 'email' | 'whatsapp';
  messageTitle: string;
  messageBody: string;
  status: 'draft' | 'scheduled' | 'sending' | 'sent' | 'paused';
  scheduledFor?: Date;
  sentAt?: Date;
  stats: {
    targeted: number;
    delivered: number;
    delayedQuietHours: number;
    skippedFrequencyCap: number;
    skippedUnsupportedChannel: number;
    conversions: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const campaignSchema = new Schema<ICampaign>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['broadcast', 'win_back', 'birthday', 'review_request'],
      default: 'broadcast',
    },
    audience: {
      type: String,
      enum: ['all', 'regulars', 'close_to_reward', 'inactive'],
      default: 'all',
    },
    channel: {
      type: String,
      enum: ['wallet_lockscreen', 'email', 'whatsapp'],
      default: 'wallet_lockscreen',
    },
    messageTitle: { type: String, required: true, trim: true },
    messageBody: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'sending', 'sent', 'paused'],
      default: 'draft',
    },
    scheduledFor: { type: Date },
    sentAt: { type: Date },
    stats: {
      targeted: { type: Number, default: 0 },
      delivered: { type: Number, default: 0 },
      delayedQuietHours: { type: Number, default: 0 },
      skippedFrequencyCap: { type: Number, default: 0 },
      skippedUnsupportedChannel: { type: Number, default: 0 },
      conversions: { type: Number, default: 0 },
    },
  },
  { timestamps: true },
);

campaignSchema.index({ businessId: 1, status: 1, scheduledFor: 1 });

export const Campaign = mongoose.model<ICampaign>('Campaign', campaignSchema);
