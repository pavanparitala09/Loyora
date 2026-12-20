import crypto from 'node:crypto';
import { CATEGORY_PRESETS, type BusinessCategory, type UserRole } from '@fourthvisit/shared';
import { Business, Location, LoyaltyProgram, Staff, Subscription, User } from './models/index.js';
import { env } from './config/env.js';
import { signAccessToken, slugify } from './utils/crypto.js';

/**
 * Strictly test-only helper for Vitest integration suites running against MongoMemoryServer.
 * NEVER imported by production server routes or src/app.ts.
 */
export async function createTestOwnerWithBusiness(params: {
  name: string;
  email: string;
  businessName: string;
  category?: BusinessCategory;
  role?: UserRole;
  phone?: string;
}) {
  const category = params.category ?? 'cafe';
  const email = params.email.trim().toLowerCase();

  const user = await User.create({
    name: params.name,
    email,
    phone: params.phone ?? '9876543210',
    googleSub: `vitest-sub-${crypto.randomUUID()}`,
    role: params.role ?? 'owner',
    accountTypeSelected: true,
    emailVerified: true,
    isActive: true,
  });

  const baseSlug = slugify(params.businessName);
  let slug = baseSlug;
  let i = 1;
  while (await Business.exists({ slug })) {
    slug = `${baseSlug}-${i++}`;
  }

  const business = await Business.create({
    ownerId: user._id,
    name: params.businessName,
    slug,
    category,
    contactEmail: email,
    contactPhone: params.phone ?? '9876543210',
    onboardingCompleted: false,
    status: 'active',
  });

  const location = await Location.create({
    businessId: business._id,
    name: 'Main Location',
    slug: 'main',
    address: '100 Main St',
    isPrimary: true,
  });

  await Staff.create({
    businessId: business._id,
    userId: user._id,
    name: user.name,
    email,
    role: 'owner',
    locationIds: [location._id],
    status: 'active',
  });

  const preset = CATEGORY_PRESETS[category] ?? CATEGORY_PRESETS.cafe;
  await LoyaltyProgram.create({
    businessId: business._id,
    name: `${params.businessName} Loyalty Card`,
    cardType: 'stamp',
    isActive: true,
    isDefault: true,
    visitCooldownMinutes: 15,
    appearance: {
      shopName: params.businessName,
      category,
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      address: location.address,
      contactInfo: email,
    },
    stampConfig: {
      totalStamps: preset.defaultStamps,
      rewardName: preset.defaultRewardName,
      autoReset: true,
      halfwayRewardEnabled: false,
      halfwayRewardName: '',
    },
  });

  await Subscription.create({
    businessId: business._id,
    plan: 'free',
    billingCycle: 'free',
    status: 'active',
    maxLoyaltyCards: env.pricing.freeMaxCards,
    freeStampAllowance: env.pricing.freeStampLimit,
    freeStampsUsed: 0,
  });

  const accessToken = signAccessToken({
    sub: user._id.toString(),
    email: user.email,
    role: user.role,
  });

  return { user, business, location, accessToken };
}
