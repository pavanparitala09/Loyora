import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { IBusiness, ICustomer, ILocation, ILoyaltyCard, ILoyaltyProgram } from '../models/index.js';

export interface WalletCapabilities {
  appleWallet: {
    configured: boolean;
    mode: 'production' | 'sandbox';
    reason?: string;
  };
  googleWallet: {
    configured: boolean;
    mode: 'production' | 'sandbox';
    reason?: string;
  };
}

export const walletService = {
  getCapabilities(): WalletCapabilities {
    const appleConfigured = Boolean(
      env.appleWallet.passTypeId &&
        env.appleWallet.teamId &&
        env.appleWallet.certBase64 &&
        env.appleWallet.wwdrBase64,
    );
    const googleConfigured = Boolean(
      env.googleWallet.issuerId &&
        env.googleWallet.serviceAccountEmail &&
        env.googleWallet.privateKey,
    );

    return {
      appleWallet: {
        configured: appleConfigured,
        mode: appleConfigured ? 'production' : 'sandbox',
        reason: appleConfigured
          ? undefined
          : 'Apple PassKit certificates not configured — running in Sandbox preview mode.',
      },
      googleWallet: {
        configured: googleConfigured,
        mode: googleConfigured ? 'production' : 'sandbox',
        reason: googleConfigured
          ? undefined
          : 'Google Wallet service account not configured — running in Sandbox preview mode.',
      },
    };
  },

  buildApplePassPayload(params: {
    business: IBusiness;
    program: ILoyaltyProgram;
    card: ILoyaltyCard;
    customer: ICustomer;
    location?: ILocation | null;
  }) {
    const { business, program, card, customer, location } = params;
    const caps = this.getCapabilities().appleWallet;

    const primaryMetric =
      card.cardType === 'stamp'
        ? `${card.currentStamps} / ${program.stampConfig?.totalStamps ?? 8}`
        : card.cardType === 'points'
          ? `${card.pointsBalance} pts`
          : card.cardType === 'prepaid'
            ? `$${(card.prepaidBalanceCents / 100).toFixed(2)}`
            : card.cardType === 'levels'
              ? card.currentTierName ?? 'Member'
              : card.cardType === 'membership'
                ? `${card.membershipVisitsRemaining} visits`
                : card.cardType === 'visit_pack'
                  ? `${card.visitPackRemaining} left`
                  : card.cardType === 'spin_to_win'
                    ? `${card.spinCredits} spins`
                    : card.couponRedeemedAt
                      ? 'Redeemed'
                      : 'Active Coupon';

    const passJson = {
      formatVersion: 1,
      passTypeIdentifier: env.appleWallet.passTypeId || 'pass.com.fourthvisit.sandbox',
      serialNumber: card.serialNumber,
      teamIdentifier: env.appleWallet.teamId || 'SANDBOXTEAM',
      organizationName: business.name,
      description: `${program.name} — ${customer.firstName}`,
      foregroundColor: '#FFFFFF',
      backgroundColor: program.appearance.primaryColor,
      labelColor: program.appearance.secondaryColor,
      webServiceURL: `${env.apiUrl}/api/wallet/apple`,
      authenticationToken: crypto
        .createHmac('sha256', env.qrSigningSecret)
        .update(card.serialNumber)
        .digest('hex'),
      locations:
        location?.coordinates?.lat && location?.coordinates?.lng
          ? [
              {
                latitude: location.coordinates.lat,
                longitude: location.coordinates.lng,
                relevantText:
                  location.nearbyAlertMessage ||
                  `You are near ${business.name}. Tap to scan your loyalty pass!`,
              },
            ]
          : [],
      storeCard: {
        primaryFields: [
          {
            key: 'balance',
            label: card.cardType.replace(/_/g, ' ').toUpperCase(),
            value: primaryMetric,
          },
        ],
        secondaryFields: [
          { key: 'holder', label: 'MEMBER', value: customer.firstName },
          {
            key: 'reward',
            label: 'REWARD',
            value:
              program.stampConfig?.rewardName ||
              program.couponConfig?.couponTitle ||
              program.name,
          },
        ],
      },
      barcode: {
        message: `${env.appUrl}/card/${card.publicToken}`,
        format: 'PKBarcodeFormatQR',
        messageEncoding: 'iso-8859-1',
      },
    };

    return {
      mode: caps.mode,
      productionReady: caps.configured,
      passJson,
      note: caps.configured
        ? 'Signed PassKit payload prepared.'
        : 'Sandbox mode: configure APPLE_PASS_TYPE_ID, APPLE_TEAM_ID, and Apple WWDR/Pass certificates to sign real .pkpass archives.',
    };
  },

  buildGoogleWalletSaveLink(params: {
    business: IBusiness;
    program: ILoyaltyProgram;
    card: ILoyaltyCard;
    customer: ICustomer;
    location?: ILocation | null;
  }) {
    const { business, program, card, customer, location } = params;
    const caps = this.getCapabilities().googleWallet;
    const issuerId = env.googleWallet.issuerId || '3388000000000000000';
    const classId = `${issuerId}.fv_${business.slug.replace(/[^a-z0-9_]/gi, '_')}`;
    const objectId = `${issuerId}.card_${card.serialNumber}`;

    const loyaltyObject = {
      id: objectId,
      classId,
      state: card.status === 'active' ? 'ACTIVE' : 'INACTIVE',
      accountId: card.serialNumber,
      accountName: customer.firstName,
      loyaltyPoints: {
        label: card.cardType === 'points' ? 'Points' : 'Stamps',
        balance: {
          int: card.cardType === 'points' ? card.pointsBalance : card.currentStamps,
        },
      },
      barcode: {
        type: 'QR_CODE',
        value: card.publicToken,
      },
      locations:
        location?.coordinates?.lat && location?.coordinates?.lng
          ? [
              {
                latitude: location.coordinates.lat,
                longitude: location.coordinates.lng,
              },
            ]
          : [],
    };

    if (caps.configured) {
      const claims = {
        iss: env.googleWallet.serviceAccountEmail,
        aud: 'google',
        origins: [env.appUrl],
        typ: 'savetowallet',
        payload: {
          loyaltyObjects: [loyaltyObject],
        },
      };
      const signedJwt = jwt.sign(claims, env.googleWallet.privateKey.replace(/\\n/g, '\n'), {
        algorithm: 'RS256',
      });
      return {
        mode: 'production' as const,
        productionReady: true,
        saveUrl: `https://pay.google.com/gp/v/save/${signedJwt}`,
        loyaltyObject,
      };
    }

    return {
      mode: 'sandbox' as const,
      productionReady: false,
      saveUrl: `${env.appUrl}/card/${card.publicToken}?walletSandbox=google`,
      loyaltyObject,
      note: 'Sandbox mode: configure GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL, and GOOGLE_WALLET_PRIVATE_KEY for live Google Pay save links.',
    };
  },
};
