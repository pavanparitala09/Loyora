import type { APIRequestContext, Page } from '@playwright/test';

export const API_PORT = Number(process.env.E2E_API_PORT ?? 5099);
export const API_BASE = process.env.PLAYWRIGHT_API_URL ?? `http://127.0.0.1:${API_PORT}`;
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'pavankumarparitala2580@gmail.com';

export interface SeededActor {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    role: 'super_admin' | 'owner' | 'manager' | 'staff' | 'viewer' | 'customer';
    accountTypeSelected: boolean;
    emailVerified: boolean;
  };
  business: {
    id: string;
    name: string;
    slug: string;
    category: string;
    onboardingCompleted: boolean;
  } | null;
  locationId: string | null;
  programId: string | null;
}

export async function resetDb(request: APIRequestContext) {
  const res = await request.post(`${API_BASE}/api/__test__/reset`);
  if (!res.ok()) {
    throw new Error(`Failed to reset test DB: ${res.status()} ${await res.text()}`);
  }
}

export async function seedActor(
  request: APIRequestContext,
  opts: {
    name: string;
    email: string;
    phone?: string;
    role?: 'super_admin' | 'owner' | 'manager' | 'staff' | 'viewer' | 'customer';
    accountTypeSelected?: boolean;
    businessName?: string;
    category?: string;
    plan?: 'free' | 'three_month' | 'twelve_month';
    subscriptionStatus?: 'active' | 'expired' | 'trial_exhausted';
    periodEndOffsetDays?: number;
    onboardingCompleted?: boolean;
    existingBusinessId?: string;
    staffRole?: 'manager' | 'staff' | 'viewer';
  },
): Promise<SeededActor> {
  const res = await request.post(`${API_BASE}/api/__test__/seed-actor`, { data: opts });
  if (!res.ok()) {
    throw new Error(`Failed to seed actor ${opts.email}: ${res.status()} ${await res.text()}`);
  }
  const body = await res.json();
  return body.data as SeededActor;
}

export async function expireSubscription(
  request: APIRequestContext,
  businessId: string,
  daysAgo = 2,
) {
  const res = await request.post(`${API_BASE}/api/__test__/expire-subscription`, {
    data: { businessId, daysAgo },
  });
  if (!res.ok()) {
    throw new Error(`Failed to expire subscription: ${res.status()} ${await res.text()}`);
  }
}

export function authHeaders(actor: SeededActor, businessIdOverride?: string) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${actor.accessToken}`,
    'Content-Type': 'application/json',
  };
  const bid = businessIdOverride ?? actor.business?.id;
  if (bid) headers['x-business-id'] = bid;
  return headers;
}

export async function loginBrowserAs(page: Page, actor: SeededActor) {
  // Inject access token & active business ID into localStorage before app boots
  await page.addInitScript(
    ({ token, businessId }) => {
      localStorage.setItem('fv_access_token', token);
      if (businessId) localStorage.setItem('fv_active_business_id', businessId);
      else localStorage.removeItem('fv_active_business_id');
    },
    { token: actor.accessToken, businessId: actor.business?.id ?? '' },
  );
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}@e2e.test`;
}

export async function apiJoinCustomer(
  request: APIRequestContext,
  businessSlug: string,
  opts: {
    firstName: string;
    whatsapp: string;
    email?: string;
    programId?: string;
    referralCode?: string;
  },
) {
  const res = await request.post(`${API_BASE}/api/customers/public/join/${businessSlug}`, {
    data: {
      firstName: opts.firstName,
      whatsapp: opts.whatsapp,
      email: opts.email,
      privacyConsent: true,
      programId: opts.programId,
      referralCode: opts.referralCode,
    },
  });
  return { status: res.status(), body: await res.json() };
}
