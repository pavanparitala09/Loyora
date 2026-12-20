import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createTestOwnerWithBusiness } from './testHelpers.js';

describe('Events, Universal QR, Notifications & Audited Adjustments Suite', () => {
  let replSet: MongoMemoryReplSet;
  const app = createApp();

  let ownerToken = '';
  let businessId = '';
  let businessSlug = '';
  let eventId = '';
  let eventQrToken = '';
  let customerId = '';
  let customerCardId = '';
  let customerPublicToken = '';

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDatabase(replSet.getUri());
    await Promise.all(
      Object.values(mongoose.models).map((m) => m.createCollection().catch(() => {})),
    );
    await Promise.all(
      Object.values(mongoose.models).map((m) => m.init().catch(() => {})),
    );

    const seeded = await createTestOwnerWithBusiness({
      name: 'Elena Owner',
      email: 'elena@eventcafe.test',
      businessName: 'Event Roast Cafe',
      category: 'cafe',
    });
    ownerToken = seeded.accessToken;
    businessId = seeded.business._id.toString();
    businessSlug = seeded.business.slug;
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (replSet) await replSet.stop();
  });

  it('creates an active Event with Bonus Stack reward & QR code, and resolves it via /qr/resolve', async () => {
    const startAt = new Date(Date.now() - 60_000).toISOString();
    const endAt = new Date(Date.now() + 24 * 3600_000).toISOString();

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-business-id', businessId)
      .send({
        name: 'Weekend Bonus Stamp Night',
        description: 'Earn 1 visit stamp + 3 bonus stamps!',
        startAt,
        endAt,
        rewardMode: 'bonus_stack',
        normalStamps: 1,
        bonusStamps: 3,
        perCustomerLimit: 1,
        eligibleGroup: 'all',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe('live');
    expect(createRes.body.data.qrToken).toMatch(/^evt_/);
    expect(createRes.body.data.qrDataUrl).toContain('data:image/png');
    eventId = createRes.body.data._id;
    eventQrToken = createRes.body.data.qrToken;

    const resolveRes = await request(app)
      .post('/api/qr/resolve')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-business-id', businessId)
      .send({ scannedCode: `https://loyora-server.vercel.app/event/${eventQrToken}` });

    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.kind).toBe('event_checkin');
    expect(resolveRes.body.data.event._id).toBe(eventId);
  });

  it('enrolls a customer with a brand-new pre-stamped Event Card, gives returning customers a separate card, and blocks duplicate claim', async () => {
    const checkinRes = await request(app)
      .post(`/api/events/public/${eventQrToken}/checkin`)
      .send({
        firstName: 'Marcus',
        whatsapp: '9876543001',
        email: 'marcus@guest.test',
        privacyConsent: true,
        enrollIfMissing: true,
      });

    expect(checkinRes.status).toBe(201);
    expect(checkinRes.body.data.stampsAwarded).toBe(4);
    expect(checkinRes.body.data.card.currentStamps).toBe(4);
    customerId = checkinRes.body.data.customer._id;
    customerCardId = checkinRes.body.data.card._id;
    customerPublicToken = checkinRes.body.data.card.publicToken;

    // Subsequent normal staff scan on this new Event Card works just like a regular card
    const normalStampRes = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-business-id', businessId)
      .send({ scannedCode: `FV_CARD:${customerPublicToken}`, bypassCooldown: true });
    expect(normalStampRes.status).toBe(201);
    expect(normalStampRes.body.data.card.currentStamps).toBe(5);

    // Duplicate check-in for the same event & customer must be rejected with 409
    const dupRes = await request(app)
      .post(`/api/events/public/${eventQrToken}/checkin`)
      .send({
        publicToken: customerPublicToken,
        enrollIfMissing: false,
      });

    expect(dupRes.status).toBe(409);

    // Returning ("old") customer who already has a regular card gets a BRAND-NEW separate Event Card
    const oldCustRes = await request(app)
      .post(`/api/customers/public/join/${businessSlug}`)
      .send({ firstName: 'RegularRoy', whatsapp: '9876543002', email: 'roy@old.test', privacyConsent: true });
    expect(oldCustRes.status).toBe(201);
    const oldCardId = oldCustRes.body.data.card._id;
    const oldCardToken = oldCustRes.body.data.card.publicToken;

    const oldInEventRes = await request(app)
      .post(`/api/events/public/${eventQrToken}/checkin`)
      .send({
        firstName: 'RegularRoy',
        whatsapp: '9876543002',
        email: 'roy@old.test',
        privacyConsent: true,
        enrollIfMissing: true,
      });
    expect(oldInEventRes.status).toBe(201);
    expect(oldInEventRes.body.data.card._id).not.toBe(oldCardId);
    expect(oldInEventRes.body.data.card.publicToken).not.toBe(oldCardToken);
    expect(oldInEventRes.body.data.card.currentStamps).toBe(4);

    // Old card must remain untouched (0 stamps)
    const oldCardCheck = await request(app).get(`/api/customers/public/card/${oldCardToken}`);
    expect(oldCardCheck.status).toBe(200);
    expect(oldCardCheck.body.data.card.currentStamps).toBe(0);

    // Owner notification should exist
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-business-id', businessId);

    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.unreadCount).toBeGreaterThanOrEqual(1);
  });

  it('rejects check-in on paused event and exports participants CSV', async () => {
    const pauseRes = await request(app)
      .patch(`/api/events/${eventId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-business-id', businessId)
      .send({ status: 'paused' });
    expect(pauseRes.status).toBe(200);

    const blockedRes = await request(app)
      .post(`/api/events/public/${eventQrToken}/checkin`)
      .send({
        firstName: 'SecondGuest',
        whatsapp: '9876543003',
        email: 'second@guest.test',
        privacyConsent: true,
      });
    expect(blockedRes.status).toBe(400);

    const csvRes = await request(app)
      .get(`/api/events/${eventId}/participants/export`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-business-id', businessId);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('Marcus');
    expect(csvRes.text).toContain('4');
  });

  it('requires mandatory reason for manual stamp adjustments and resolves customer QR tokens', async () => {
    const invalidAdj = await request(app)
      .post(`/api/customers/${customerId}/stamps/adjust`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-business-id', businessId)
      .send({ cardId: customerCardId, delta: 1, reason: '' });
    expect(invalidAdj.status).toBe(400);

    const validAdj = await request(app)
      .post(`/api/customers/${customerId}/stamps/adjust`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-business-id', businessId)
      .send({ cardId: customerCardId, delta: -1, reason: 'Corrected accidental scan' });
    expect(validAdj.status).toBe(200);
    expect(validAdj.body.data.card.currentStamps).toBe(4);

    const qrResolve = await request(app)
      .post('/api/qr/resolve')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-business-id', businessId)
      .send({ scannedCode: `FV_CARD:${customerPublicToken}` });
    expect(qrResolve.status).toBe(200);
    expect(qrResolve.body.data.kind).toBe('customer_card');
    expect(qrResolve.body.data.customer._id).toBe(customerId);
    expect(businessSlug).toBeTruthy();
  });
});
