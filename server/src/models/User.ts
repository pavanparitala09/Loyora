import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { UserRole } from '@fourthvisit/shared';

export interface IRefreshSession {
  tokenHash: string;
  userAgent?: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  phoneVerified: boolean;
  googleSub?: string;
  avatarUrl?: string;
  passwordHash?: string;
  role: UserRole;
  accountTypeSelected: boolean;
  emailVerified: boolean;
  emailAuthoritative: boolean;
  hostedDomain?: string;
  sessions: IRefreshSession[];
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const refreshSessionSchema = new Schema<IRefreshSession>(
  {
    tokenHash: { type: String, required: true },
    userAgent: { type: String },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { _id: false },
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    phoneVerified: { type: Boolean, default: false },
    googleSub: { type: String, unique: true, sparse: true },
    avatarUrl: { type: String, default: '' },
    passwordHash: { type: String, default: '' },
    role: {
      type: String,
      enum: ['super_admin', 'owner', 'manager', 'staff', 'viewer', 'customer'],
      default: 'owner',
    },
    accountTypeSelected: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: true },
    emailAuthoritative: { type: Boolean, default: false },
    hostedDomain: { type: String, trim: true, lowercase: true },
    sessions: { type: [refreshSessionSchema], default: [] },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

export const User = mongoose.model<IUser>('User', userSchema);
