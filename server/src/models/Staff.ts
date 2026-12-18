import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { UserRole } from '@fourthvisit/shared';

export interface IStaff extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  userId?: Types.ObjectId;
  name: string;
  email: string;
  role: Extract<UserRole, 'owner' | 'manager' | 'staff' | 'viewer'>;
  permissions?: string[];
  locationIds: Types.ObjectId[];
  status: 'invited' | 'active' | 'revoked';
  inviteTokenHash?: string | null;
  invitedBy?: Types.ObjectId;
  stampsIssuedCount: number;
  lastActiveAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const staffSchema = new Schema<IStaff>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: {
      type: String,
      enum: ['owner', 'manager', 'staff', 'viewer'],
      default: 'staff',
    },
    permissions: [{ type: String }],
    locationIds: [{ type: Schema.Types.ObjectId, ref: 'Location' }],
    status: {
      type: String,
      enum: ['invited', 'active', 'revoked'],
      default: 'active',
    },
    inviteTokenHash: { type: String, default: null },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    stampsIssuedCount: { type: Number, default: 0 },
    lastActiveAt: { type: Date },
  },
  { timestamps: true },
);

staffSchema.index({ businessId: 1, email: 1 }, { unique: true });
staffSchema.index({ userId: 1, businessId: 1 });

export const Staff = mongoose.model<IStaff>('Staff', staffSchema);
