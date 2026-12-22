import { expect, test } from '@playwright/test';
import {
  ADMIN_EMAIL,
  API_BASE,
  apiJoinCustomer,
  authHeaders,
  loginBrowserAs,
  resetDb,
  seedActor,
  uniqueEmail,
} from './helpers/fixtures';

// Minimal valid 1x1 PNG buffer for payment proof upload tests
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test.describe('06 · Referral Stamp Accounting & Admin Payment Proof / Records', () => {
  test('REF-02: Referral reward consumes free-plan cumulative allowance and stops cleanly at 100', async ({ request }) => {
    const owner = await seedActor(request, {
      name: 'Ref Cap Owner',
      email: uniqueEmail('ref-cap'),
      businessName: 'Ref Limit Cafe',
      plan: 'free',
    });

    const referrer = await apiJoinCustomer(request, owner.business!.slug, {
      firstName: 'Referrer One',
      whatsapp: '9876580001',
    });
    const refCode = referrer.body.data.customer.referralCode;
    const referrerCardId = referrer.body.data.card._id;

    // Bring cumulative free-plan stamps to 98 (9 x 10 + 8)
    for (let i = 0; i < 9; i++) {
      expect(
        (await request.post(`${API_BASE}/api/visits`, {
          headers: authHeaders(owner),
          data: { cardId: referrerCardId, stampCount: 10, bypassCooldown: true },
        })).status(),
      ).toBe(201);
    }
    expect(
      (await request.post(`${API_BASE}/api/visits`, {
        headers: authHeaders(owner),
        data: { cardId: referrerCardId, stampCount: 8, bypassCooldown: true },
      })).status(),
    ).toBe(201);

    // Friend joins using referral code and makes 1st visit (visit = #99, referrer bonus = #100, referred bonus = BLOCKED at 100!)
    const friend = await apiJoinCustomer(request, owner.business!.slug, {
      firstName: 'Friend One',
      whatsapp: '9876580002',
      referralCode: refCode,
    });
    const visit = await request.post(`${API_BASE}/api/visits`, {
      headers: authHeaders(owner),
      data: { cardId: friend.body.data.card._id, stampCount: 1, bypassCooldown: true },
    });
    expect(visit.status()).toBe(201);

    // Free allowance must now be EXACTLY 100 (NOT 101!)
    const billing = (await (await request.get(`${API_BASE}/api/billing/status`, {
      headers: authHeaders(owner),
    })).json()).data;
    expect(billing.cumulativeStamps).toBe(100);
    expect(billing.subscription.freeStampsUsed).toBe(100);

    // Any additional stamp visit must now be REJECTED (402)
    const extra = await request.post(`${API_BASE}/api/visits`, {
      headers: authHeaders(owner),
      data: { cardId: referrerCardId, stampCount: 1, bypassCooldown: true },
    });
    expect(extra.status()).toBe(402);
  });

  test('REF-03 & REF-04: Duplicate and concurrent referral rewards cannot double-credit stamps', async ({ request }) => {
    const owner = await seedActor(request, {
      name: 'Ref Dup Owner',
      email: uniqueEmail('ref-dup'),
      businessName: 'Ref Atomic Cafe',
      plan: 'free',
    });

    const referrer = await apiJoinCustomer(request, owner.business!.slug, {
      firstName: 'Atomic Referrer',
      whatsapp: '9876581001',
    });
    const friend = await apiJoinCustomer(request, owner.business!.slug, {
      firstName: 'Atomic Friend',
      whatsapp: '9876581002',
      referralCode: referrer.body.data.customer.referralCode,
    });

    // Fire 3 simultaneous visits for the newly invited friend
    const results = await Promise.all(
      Array.from({ length: 3 }, () =>
        request.post(`${API_BASE}/api/visits`, {
          headers: authHeaders(owner),
          data: { cardId: friend.body.data.card._id, stampCount: 1, bypassCooldown: true },
        }),
      ),
    );
    expect(results.every((r) => r.status() === 201)).toBe(true);

    // Referrer should have received EXACTLY 1 referral bonus stamp (not 3!)
    const refCard = (await (await request.get(
      `${API_BASE}/api/customers/public/card/${referrer.body.data.card.publicToken}`,
    )).json()).data;
    expect(refCard.card.currentStamps).toBe(1);
    const refBonusTxs = refCard.history.stamps.filter((t: { type: string }) => t.type === 'bonus_referral');
    expect(refBonusTxs.length).toBe(1);
  });

  test('PAY-01..07: Admin proof upload, invalid file rejection, strict privacy, search, filters & CSV export', async ({ page, request }) => {
    await resetDb(request);
    const admin = await seedActor(request, {
      name: 'Platform Admin',
      email: ADMIN_EMAIL,
      role: 'super_admin',
    });
    const ownerA = await seedActor(request, {
      name: 'Pay Owner Alpha',
      email: uniqueEmail('pay-alpha'),
      businessName: 'PayAlpha Coffee',
      plan: 'free',
    });
    const ownerB = await seedActor(request, {
      name: 'Pay Owner Beta',
      email: uniqueEmail('pay-beta'),
      businessName: 'PayBeta Spa',
      plan: 'free',
    });

    // Owner A requests 3-month (₹999), Owner B requests 12-month (₹2,999)
    const prARes = await request.post(`${API_BASE}/api/billing/request-premium`, {
      headers: authHeaders(ownerA),
      data: { plan: 'three_month', paymentReference: 'UTRALPHA999' },
    });
    const prAId = (await prARes.json()).data._id;

    const prBRes = await request.post(`${API_BASE}/api/billing/request-premium`, {
      headers: authHeaders(ownerB),
      data: { plan: 'twelve_month', paymentReference: 'UTRBETA2999' },
    });
    const prBId = (await prBRes.json()).data._id;

    // PAY-02: Invalid proof file type rejected (400)
    const badFileRes = await request.post(`${API_BASE}/api/admin/premium-requests/${prAId}/approve`, {
      headers: { Authorization: `Bearer ${admin.accessToken}` },
      multipart: {
        plan: 'three_month',
        amountInr: '999',
        paymentReference: 'UTRALPHA999',
        paymentProof: {
          name: 'malicious.txt',
          mimeType: 'text/plain',
          buffer: Buffer.from('not an image'),
        },
      },
    });
    expect(badFileRes.status()).toBe(400);

    // PAY-01: Valid PNG proof uploaded on approval
    const secretNote = 'ADMIN-SECRET-CHECK-884422';
    const approveARes = await request.post(`${API_BASE}/api/admin/premium-requests/${prAId}/approve`, {
      headers: { Authorization: `Bearer ${admin.accessToken}` },
      multipart: {
        plan: 'three_month',
        amountInr: '999',
        paymentReference: 'UTRALPHA999',
        adminNote: secretNote,
        paymentProof: {
          name: 'receipt-alpha.png',
          mimeType: 'image/png',
          buffer: TINY_PNG,
        },
      },
    });
    expect(approveARes.status()).toBe(200);
    const paymentAId = (await approveARes.json()).data.payment._id;

    // Duplicate approval blocked (409)
    const dupApprove = await request.post(`${API_BASE}/api/admin/premium-requests/${prAId}/approve`, {
      headers: authHeaders(admin),
      data: { paymentReference: 'UTRALPHA999' },
    });
    expect(dupApprove.status()).toBe(409);

    // Approve B (12-month) without proof
    expect(
      (await request.post(`${API_BASE}/api/admin/premium-requests/${prBId}/approve`, {
        headers: authHeaders(admin),
        data: { plan: 'twelve_month', amountInr: 2999, paymentReference: 'UTRBETA2999', adminNote: 'Bank batch 12' },
      })).status(),
    ).toBe(200);

    // PAY-03: Proof access strictly admin-only
    expect((await request.get(`${API_BASE}/api/admin/payments/${paymentAId}/proof`)).status()).toBe(401);
    expect(
      (await request.get(`${API_BASE}/api/admin/payments/${paymentAId}/proof`, {
        headers: authHeaders(ownerA),
      })).status(),
    ).toBe(403);
    const adminProofRes = await request.get(`${API_BASE}/api/admin/payments/${paymentAId}/proof`, {
      headers: authHeaders(admin),
    });
    expect(adminProofRes.status()).toBe(200);
    expect(adminProofRes.headers()['content-type']).toContain('image/png');
    expect(adminProofRes.headers()['x-content-type-options']).toBe('nosniff');

    // PAY-04: Internal admin note and proof key NOT leaked to business owner
    const ownerBilling = await (await request.get(`${API_BASE}/api/billing/status`, {
      headers: authHeaders(ownerA),
    })).json();
    expect(JSON.stringify(ownerBilling)).not.toContain(secretNote);
    expect(JSON.stringify(ownerBilling)).not.toContain('proofStorageKey');

    // PAY-05: Search by UTR / business name / email
    const searchRes = await (await request.get(`${API_BASE}/api/admin/payments?search=UTRALPHA999`, {
      headers: authHeaders(admin),
    })).json();
    expect(searchRes.data.length).toBe(1);
    expect(searchRes.data[0].businessName).toBe('PayAlpha Coffee');
    expect(searchRes.data[0].hasProof).toBe(true);

    // PAY-06: Filter by plan
    const twelveOnly = await (await request.get(`${API_BASE}/api/admin/payments?plan=twelve_month`, {
      headers: authHeaders(admin),
    })).json();
    expect(twelveOnly.data.every((p: { plan: string }) => p.plan === 'twelve_month')).toBe(true);
    expect(twelveOnly.data.some((p: { paymentReference: string }) => p.paymentReference === 'UTRBETA2999')).toBe(true);

    // PAY-07: CSV export respects filters & NEVER leaks internal admin note or proof URLs
    const csvRes = await request.get(`${API_BASE}/api/admin/payments/export?search=UTRALPHA999`, {
      headers: authHeaders(admin),
    });
    expect(csvRes.status()).toBe(200);
    expect(csvRes.headers()['content-type']).toContain('text/csv');
    const csvText = await csvRes.text();
    expect(csvText).toContain('PayAlpha Coffee');
    expect(csvText).not.toContain('PayBeta Spa');
    expect(csvText).not.toContain(secretNote);
    expect(csvText).not.toContain('proofStorageKey');

    // Admin Payments UI loads and shows uploaded proof badge in the visible desktop table
    await loginBrowserAs(page, admin);
    await page.goto('/admin/payments', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('table').getByText('PayAlpha Coffee')).toBeVisible();
    await expect(page.locator('table').getByText('Uploaded').first()).toBeVisible();
  });
});
