import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IMessage extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  campaignId?: Types.ObjectId;
  customerId: Types.ObjectId;
  channel: 'wallet_lockscreen' | 'email' | 'whatsapp';
  subject?: string;
  body: string;
  status: 'queued' | 'delayed_quiet_hours' | 'sent' | 'skipped_cap' | 'failed' | 'unsupported';
  scheduledFor: Date;
  sentAt?: Date;
  errorMessage?: string;
  createdAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    channel: {
      type: String,
      enum: ['wallet_lockscreen', 'email', 'whatsapp'],
      required: true,
    },
    subject: { type: String },
    body: { type: String, required: true },
    status: {
      type: String,
      enum: ['queued', 'delayed_quiet_hours', 'sent', 'skipped_cap', 'failed', 'unsupported'],
      default: 'queued',
    },
    scheduledFor: { type: Date, default: Date.now },
    sentAt: { type: Date },
    errorMessage: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

messageSchema.index({ businessId: 1, customerId: 1, createdAt: -1 });

export const Message = mongoose.model<IMessage>('Message', messageSchema);
