import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

function intEnv(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST),
  port: intEnv('PORT', 5001),
  appUrl: (
    process.env.APP_URL ||
    (process.env.NODE_ENV === 'production'
      ? 'https://loyora-server.vercel.app'
      : 'http://localhost:5173')
  ).replace(/\/+$/, ''),
  apiUrl: (
    process.env.API_URL ||
    (process.env.NODE_ENV === 'production'
      ? 'https://loyora.onrender.com'
      : 'http://localhost:5001')
  ).replace(/\/+$/, ''),
  mongodbUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/fourthvisit',
  redisUrl: process.env.REDIS_URL ?? '',
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET ?? 'dev-fourthvisit-access-secret-change-in-prod',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET ?? 'dev-fourthvisit-refresh-secret-change-in-prod',
  qrSigningSecret:
    process.env.QR_SIGNING_SECRET ?? 'dev-fourthvisit-qr-secret-change-in-prod',
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL ?? '15m',
  refreshTokenTtlDays: intEnv('REFRESH_TOKEN_TTL_DAYS', 30),
  storageDriver: (process.env.STORAGE_DRIVER ?? 'local') as 'local' | 's3' | 'cloudinary',
  emailDriver: (process.env.EMAIL_DRIVER ?? 'console') as 'console' | 'smtp',
  emailFrom: process.env.EMAIL_FROM ?? 'hello@fourthvisit.local',
  paymentDriver: (process.env.PAYMENT_DRIVER ?? 'sandbox') as 'sandbox' | 'stripe',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? '',
  appleWallet: {
    passTypeId: process.env.APPLE_PASS_TYPE_ID ?? '',
    teamId: process.env.APPLE_TEAM_ID ?? '',
    certBase64: process.env.APPLE_PASS_CERT_BASE64 ?? '',
    certPassword: process.env.APPLE_PASS_CERT_PASSWORD ?? '',
    wwdrBase64: process.env.APPLE_WWDR_CERT_BASE64 ?? '',
  },
  googleWallet: {
    issuerId: process.env.GOOGLE_WALLET_ISSUER_ID ?? '',
    serviceAccountEmail: process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL ?? '',
    privateKey: process.env.GOOGLE_WALLET_PRIVATE_KEY ?? '',
  },
  adminEmail: (process.env.ADMIN_EMAIL ?? 'pavankumarparitala2580@gmail.com').trim().toLowerCase(),
  googleOauth: {
    clientId:
      process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() ||
      process.env.VITE_GOOGLE_CLIENT_ID?.trim() ||
      '',
    clientSecret: (process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? '').trim(),
  },
  pricing: {
    freeStampLimit: intEnv('PLAN_FREE_STAMP_LIMIT', 100),
    freeMaxCards: intEnv('PLAN_FREE_MAX_CARDS', 1),
    threeMonthPriceInr: intEnv('PLAN_THREE_MONTH_PRICE_INR', 999),
    twelveMonthPriceInr: intEnv('PLAN_TWELVE_MONTH_PRICE_INR', 2999),
    starterMonthlyCents: intEnv('PLAN_STARTER_MONTHLY_CENTS', 1500),
    starterAnnualCents: intEnv('PLAN_STARTER_ANNUAL_CENTS', 15000),
    unlimitedMonthlyCents: intEnv('PLAN_UNLIMITED_MONTHLY_CENTS', 2900),
    unlimitedAnnualCents: intEnv('PLAN_UNLIMITED_ANNUAL_CENTS', 29000),
  },
};
