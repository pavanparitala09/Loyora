import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type SupportMessageStatus = 'open' | 'replied' | 'closed';

export interface ISupportMessage extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  senderUserId: Types.ObjectId;
  senderName: string;
  senderEmail: string;
  senderPhone?: string;
  subject: string;
  message: string;
  status: SupportMessageStatus;
  adminReply?: string;
  repliedByUserId?: Types.ObjectId;
  repliedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const supportMessageSchema = new Schema<ISupportMessage>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    senderUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    senderName: { type: String, required: true, trim: true },
    senderEmail: { type: String, required: true, trim: true },
    senderPhone: { type: String, trim: true, default: '' },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: ['open', 'replied', 'closed'],
      default: 'open',
      index: true,
    },
    adminReply: { type: String, trim: true, default: '' },
    repliedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    repliedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

supportMessageSchema.index({ status: 1, createdAt: -1 });
supportMessageSchema.index({ businessId: 1, createdAt: -1 });

export const SupportMessage = mongoose.model<ISupportMessage>(
  'SupportMessage',
  supportMessageSchema,
);
