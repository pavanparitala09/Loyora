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

function normalizeHexColor(hex?: string, fallback = '#1F2937'): string {
  if (!hex) return fallback;
  const clean = hex.trim();
  if (/^#[0-9a-f]{6}$/i.test(clean)) return clean.toUpperCase();
  if (/^#[0-9a-f]{3}$/i.test(clean)) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`.toUpperCase();
  }
  return fallback;
}

function resolveHttpsUri(url: string | undefined, publicWebOrigin: string, apiOrigin: string, fallbackPath: string): string {
  if (url) {
    if (url.startsWith('https://')) return url;
    if (url.startsWith('/uploads') && apiOrigin.startsWith('https://')) {
      return `${apiOrigin}${url}`;
    }
    if (url.startsWith('/') && publicWebOrigin.startsWith('https://')) {
      return `${publicWebOrigin}${url}`;
    }
  }
  const safeBase = publicWebOrigin.startsWith('https://')
    ? publicWebOrigin
    : 'https://loyora-server.vercel.app';
  return `${safeBase}${fallbackPath}`;
}

function cleanPrivateKey(raw: string): string {
  return raw
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\n/g, '\n');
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
        message: `FV_CARD:${card.publicToken}`,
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
    requestOrigin?: string;
  }) {
    const { business, program, card, customer, location, requestOrigin } = params;
    const caps = this.getCapabilities().googleWallet;
    const issuerId = env.googleWallet.issuerId.trim() || '3388000000000000000';
    const cleanSlug = business.slug.replace(/[^a-z0-9_]/gi, '_');
    const progSuffix = program._id.toString().slice(-6);
    const classId = `${issuerId}.fv_${cleanSlug}_${progSuffix}`;
    const cleanSerial = card.serialNumber.replace(/[^a-z0-9_.-]/gi, '_');
    const objectId = `${issuerId}.card_${cleanSerial}`;

    const originsList = Array.from(
      new Set(
        [
          ...env.appUrl.split(',').map((u) => u.trim().replace(/\/+$/, '')),
          requestOrigin?.trim().replace(/\/+$/, ''),
          'https://loyora-server.vercel.app',
        ].filter((u): u is string => Boolean(u && /^https?:\/\//i.test(u))),
      ),
    );
    const primaryOrigin =
      originsList.find((u) => u.startsWith('https://')) ||
      originsList[0] ||
      'https://loyora-server.vercel.app';

    const categoryImg =
      program.appearance.category === 'barber'
        ? 'barber.jpg'
        : program.appearance.category === 'gym'
          ? 'gym.jpg'
          : 'cafe.jpg';

    const programLogoUri = resolveHttpsUri(
      program.appearance.logoUrl || business.logoUrl,
      primaryOrigin,
      env.apiUrl,
      `/assets/categories/${categoryImg}`,
    );

    const heroUri =
      program.appearance.heroImageUrl && program.appearance.heroImageUrl.startsWith('https://')
        ? program.appearance.heroImageUrl
        : undefined;

    const totalStamps = program.stampConfig?.totalStamps ?? 8;
    const remaining = Math.max(0, totalStamps - card.currentStamps);
    const rewardTitle =
      program.stampConfig?.rewardName ||
      program.couponConfig?.couponTitle ||
      program.name ||
      'Loyalty Reward';

    const loyaltyClass = {
      id: classId,
      issuerName: business.name.slice(0, 20),
      programName: program.name || `${business.name} Loyalty`,
      programLogo: {
        sourceUri: { uri: programLogoUri },
        contentDescription: {
          defaultValue: { language: 'en-US', value: `${business.name} logo` },
        },
      },
      ...(heroUri
        ? {
            heroImage: {
              sourceUri: { uri: heroUri },
              contentDescription: {
                defaultValue: { language: 'en-US', value: `${business.name} card banner` },
              },
            },
          }
        : {}),
      hexBackgroundColor: normalizeHexColor(program.appearance.primaryColor, '#1E293B'),
      reviewStatus: 'UNDER_REVIEW',
    };

    const primaryLabel =
      card.cardType === 'points'
        ? 'POINTS'
        : card.cardType === 'prepaid'
          ? 'BALANCE'
          : card.cardType === 'membership'
            ? 'VISITS LEFT'
            : 'STAMPS';

    const primaryValue =
      card.cardType === 'points'
        ? `${card.pointsBalance}`
        : card.cardType === 'prepaid'
          ? `$${(card.prepaidBalanceCents / 100).toFixed(2)}`
          : card.cardType === 'membership'
            ? `${card.membershipVisitsRemaining}`
            : `${card.currentStamps} / ${totalStamps}`;

    const loyaltyObject = {
      id: objectId,
      classId,
      state: card.status === 'active' ? 'ACTIVE' : 'INACTIVE',
      accountId: card.serialNumber,
      accountName: customer.firstName,
      loyaltyPoints: {
        label: primaryLabel,
        balance: {
          string: primaryValue,
        },
      },
      secondaryLoyaltyPoints: {
        label: card.cardType === 'stamp' ? 'TO GO' : 'STATUS',
        balance: {
          string:
            card.cardType === 'stamp'
              ? remaining === 0
                ? 'Reward Ready!'
                : `${remaining} to go`
              : 'Active Member',
        },
      },
      textModulesData: [
        { id: 'reward', header: 'REWARD', body: rewardTitle },
        { id: 'member', header: 'MEMBER', body: customer.firstName },
      ],
      barcode: {
        type: 'QR_CODE',
        value: `FV_CARD:${card.publicToken}`,
        alternateText: card.serialNumber.replace(/^FV-/, ''),
      },
      ...(primaryOrigin.startsWith('https://')
        ? {
            linksModuleData: {
              uris: [
                {
                  uri: `${primaryOrigin}/card/${card.publicToken}`,
                  description: 'View Digital Card & Rewards',
                  id: 'web_card',
                },
              ],
            },
          }
        : {}),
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
      try {
        const claims = {
          iss: env.googleWallet.serviceAccountEmail.trim(),
          aud: 'google',
          origins: originsList,
          typ: 'savetowallet',
          payload: {
            loyaltyClasses: [loyaltyClass],
            loyaltyObjects: [loyaltyObject],
          },
        };
        const signedJwt = jwt.sign(claims, cleanPrivateKey(env.googleWallet.privateKey), {
          algorithm: 'RS256',
        });
        return {
          mode: 'production' as const,
          productionReady: true,
          saveUrl: `https://pay.google.com/gp/v/save/${signedJwt}`,
          loyaltyClass,
          loyaltyObject,
          note: 'Signed Google Wallet pass ready — tap Add to Google Wallet to save.',
        };
      } catch (err) {
        return {
          mode: 'sandbox' as const,
          productionReady: false,
          saveUrl: `${primaryOrigin}/card/${card.publicToken}?walletSandbox=google`,
          loyaltyClass,
          loyaltyObject,
          note: `Google Wallet key signing error (${err instanceof Error ? err.message : 'invalid RSA private key'}). Check GOOGLE_WALLET_PRIVATE_KEY formatting in backend env.`,
        };
      }
    }

    return {
      mode: 'sandbox' as const,
      productionReady: false,
      saveUrl: `${primaryOrigin}/card/${card.publicToken}?walletSandbox=google`,
      loyaltyClass,
      loyaltyObject,
      note: 'Sandbox preview: add GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL, and GOOGLE_WALLET_PRIVATE_KEY on the backend to enable live Google Pay saving.',
    };
  },
};
