import { z } from 'zod';

export const USER_ROLES = ['super_admin', 'owner', 'manager', 'staff', 'viewer'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  businessName: z.string().trim().min(2, 'Shop name is required').max(100),
  category: z.enum([
    'cafe',
    'barber',
    'bakery',
    'nails',
    'lashes',
    'gym',
    'florist',
    'pet_grooming',
    'custom',
  ]).default('cafe'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email required').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Invalid reset token'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10, 'Invalid verification token'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
