import QRCode from 'qrcode';
import type { Types } from 'mongoose';
import { QRToken } from '../models/index.js';
import { randomToken, signQrPayload, verifyQrSignature } from '../utils/crypto.js';
import { BadRequestError, ConflictError, UnauthorizedError } from '../utils/errors.js';

export interface SignedQrPayload {
  tokenId: string;
  businessId: string;
  locationId?: string;
  programId?: string;
  cardId?: string;
  purpose: 'counter_checkin' | 'customer_card';
  nonce: string;
  exp: number;
  sig: string;
}

export const qrService = {
  async issueToken(params: {
    businessId: Types.ObjectId;
    locationId?: Types.ObjectId;
    programId?: Types.ObjectId;
    cardId?: Types.ObjectId;
    staffId?: Types.ObjectId;
    purpose: 'counter_checkin' | 'customer_card';
    ttlSeconds?: number;
  }) {
    const ttlSeconds = params.ttlSeconds ?? (params.purpose === 'counter_checkin' ? 25 : 120);
    const nonce = randomToken(16);
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
    const exp = Math.floor(expiresAt.getTime() / 1000);

    const rawBody = `${params.businessId.toString()}:${params.purpose}:${nonce}:${exp}:${params.cardId?.toString() ?? ''}`;
    const signature = signQrPayload(rawBody);

    const doc = await QRToken.create({
      businessId: params.businessId,
      locationId: params.locationId,
      programId: params.programId,
      cardId: params.cardId,
      staffId: params.staffId,
      purpose: params.purpose,
      nonce,
      signature,
      expiresAt,
    });

    const payload: SignedQrPayload = {
      tokenId: doc._id.toString(),
      businessId: params.businessId.toString(),
      locationId: params.locationId?.toString(),
      programId: params.programId?.toString(),
      cardId: params.cardId?.toString(),
      purpose: params.purpose,
      nonce,
      exp,
      sig: signature,
    };

    const encodedToken = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const qrDataUrl = await QRCode.toDataURL(encodedToken, {
      width: 280,
      margin: 1,
      color: { dark: '#090D16', light: '#FFFFFF' },
    });

    return {
      token: encodedToken,
      qrDataUrl,
      expiresAt: expiresAt.toISOString(),
      ttlSeconds,
    };
  },

  async verifyAndConsumeToken(encodedToken: string, expectedBusinessId?: Types.ObjectId) {
    const trimmed = encodedToken.trim();
    if (/^(loyora|fourthvisit):\/\/preview-pass/i.test(trimmed)) {
      throw new BadRequestError(
        'That is a sample preview QR. Ask the customer to show their saved Loyalty Card QR.',
      );
    }
    if (/\/join\/[a-z0-9_-]+/i.test(trimmed)) {
      throw new BadRequestError(
        'That is your shop Join QR poster. Ask the customer to show their personal Loyalty Card QR instead.',
      );
    }

    let decoded: SignedQrPayload;
    try {
      const json = Buffer.from(trimmed, 'base64url').toString('utf8');
      decoded = JSON.parse(json) as SignedQrPayload;
    } catch {
      throw new BadRequestError(
        'Unrecognized QR code — please scan the QR shown on the customer’s loyalty card.',
      );
    }

    if (
      !decoded.tokenId ||
      !decoded.businessId ||
      !decoded.nonce ||
      !decoded.exp ||
      !decoded.sig
    ) {
      throw new BadRequestError('Incomplete QR token payload');
    }

    if (expectedBusinessId && decoded.businessId !== expectedBusinessId.toString()) {
      throw new UnauthorizedError('QR token belongs to a different business');
    }

    if (decoded.exp * 1000 < Date.now()) {
      throw new UnauthorizedError('QR token has expired — please refresh and scan again');
    }

    const rawBody = `${decoded.businessId}:${decoded.purpose}:${decoded.nonce}:${decoded.exp}:${decoded.cardId ?? ''}`;
    if (!verifyQrSignature(rawBody, decoded.sig)) {
      throw new UnauthorizedError('Invalid QR token signature');
    }

    // Atomically mark as consumed to prevent replay attacks
    const consumed = await QRToken.findOneAndUpdate(
      {
        _id: decoded.tokenId,
        nonce: decoded.nonce,
        consumedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { consumedAt: new Date() } },
      { new: true },
    );

    if (!consumed) {
      throw new ConflictError('QR token already used or expired (replay blocked)', 'QR_REPLAY_BLOCKED');
    }

    return { decoded, tokenDoc: consumed };
  },
};
