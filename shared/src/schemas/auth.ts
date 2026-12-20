import { z } from 'zod';

export const USER_ROLES = ['super_admin', 'owner', 'manager', 'staff', 'viewer', 'customer'] as const;
export type UserRole = (typeof USER_ROLES)[number];

const PHONE_10_REGEX = /^\d{10}$/;

const optionalPhoneSchema = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || PHONE_10_REGEX.test(v),
    'Enter a valid 10-digit mobile number',
  )
  .optional();

export const googleAuthSchema = z.object({
  credential: z.string().min(20, 'Google ID token is required'),
  accountType: z.enum(['owner', 'customer']).optional(),
  phone: optionalPhoneSchema,
  businessName: z.string().trim().min(2).max(100).optional(),
  category: z
    .enum([
      'cafe',
      'barber',
      'bakery',
      'nails',
      'lashes',
      'gym',
      'florist',
      'pet_grooming',
      'custom',
    ])
    .optional(),
});

export const completeRoleSchema = z
  .object({
    accountType: z.enum(['owner', 'customer']),
    phone: optionalPhoneSchema,
    businessName: z.string().trim().min(2, 'Business name must be at least 2 characters').max(100).optional(),
    category: z
      .enum([
        'cafe',
        'barber',
        'bakery',
        'nails',
        'lashes',
        'gym',
        'florist',
        'pet_grooming',
        'custom',
      ])
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.accountType === 'customer') {
      if (!PHONE_10_REGEX.test((data.phone ?? '').trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['phone'],
          message: 'A valid 10-digit mobile number is required for customers',
        });
      }
    }
  });

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
  phone: z
    .string()
    .trim()
    .regex(PHONE_10_REGEX, 'Enter a valid 10-digit mobile number'),
});

export type GoogleAuthInput = z.infer<typeof googleAuthSchema>;
export type CompleteRoleInput = z.infer<typeof completeRoleSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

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
