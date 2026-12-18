import { z } from 'zod';

export const EVENT_STATUSES = [
  'draft',
  'scheduled',
  'live',
  'paused',
  'completed',
  'cancelled',
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_REWARD_MODES = ['bonus_stack', 'replace_normal', 'other'] as const;
export type EventRewardMode = (typeof EVENT_REWARD_MODES)[number];

export const EVENT_OTHER_REWARD_KINDS = [
  'bonus_points',
  'double_points',
  'free_reward',
  'discount_coupon',
  'special_offer',
  'custom',
] as const;
export type EventOtherRewardKind = (typeof EVENT_OTHER_REWARD_KINDS)[number];

export const EVENT_ELIGIBLE_GROUPS = ['all', 'new', 'regular', 'loyal'] as const;
export type EventEligibleGroup = (typeof EVENT_ELIGIBLE_GROUPS)[number];

export const EVENT_VISIBILITIES = ['public', 'members_only', 'private_qr'] as const;
export type EventVisibility = (typeof EVENT_VISIBILITIES)[number];

export const createEventSchema = z
  .object({
    name: z.string().trim().min(2, 'Event name is required').max(120),
    description: z.string().trim().max(1000).optional().default(''),
    bannerUrl: z.string().trim().max(500).optional().default(''),
    startAt: z.string().datetime({ offset: true }).or(z.string().min(8)),
    endAt: z.string().datetime({ offset: true }).or(z.string().min(8)),
    locationIds: z.array(z.string()).optional().default([]),
    programId: z.string().optional(),
    rewardMode: z.enum(EVENT_REWARD_MODES).default('bonus_stack'),
    normalStamps: z.number().int().min(0).max(20).optional().default(1),
    bonusStamps: z.number().int().min(0).max(50).optional().default(2),
    otherReward: z
      .object({
        kind: z.enum(EVENT_OTHER_REWARD_KINDS).default('bonus_points'),
        title: z.string().trim().min(1).max(160).default('Event Special Perk'),
        pointsValue: z.number().int().min(0).max(50000).optional().default(50),
        discountText: z.string().trim().max(80).optional().default(''),
      })
      .optional(),
    maxParticipants: z.number().int().min(1).nullable().optional().default(null),
    perCustomerLimit: z.number().int().min(1).max(100).optional().default(1),
    eligibleGroup: z.enum(EVENT_ELIGIBLE_GROUPS).optional().default('all'),
    visibility: z.enum(EVENT_VISIBILITIES).optional().default('public'),
    status: z.enum(EVENT_STATUSES).optional().default('scheduled'),
  })
  .refine(
    (data) => new Date(data.endAt).getTime() > new Date(data.startAt).getTime(),
    { message: 'Event end date/time must be after start date/time', path: ['endAt'] },
  );

export const updateEventSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  bannerUrl: z.string().trim().max(500).optional(),
  startAt: z.string().optional(),
  endAt: z.string().optional(),
  locationIds: z.array(z.string()).optional(),
  programId: z.string().optional(),
  rewardMode: z.enum(EVENT_REWARD_MODES).optional(),
  normalStamps: z.number().int().min(0).max(20).optional(),
  bonusStamps: z.number().int().min(0).max(50).optional(),
  otherReward: z
    .object({
      kind: z.enum(EVENT_OTHER_REWARD_KINDS),
      title: z.string().trim().min(1).max(160),
      pointsValue: z.number().int().min(0).max(50000).optional(),
      discountText: z.string().trim().max(80).optional(),
    })
    .optional(),
  maxParticipants: z.number().int().min(1).nullable().optional(),
  perCustomerLimit: z.number().int().min(1).max(100).optional(),
  eligibleGroup: z.enum(EVENT_ELIGIBLE_GROUPS).optional(),
  visibility: z.enum(EVENT_VISIBILITIES).optional(),
  status: z.enum(EVENT_STATUSES).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
