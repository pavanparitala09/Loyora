import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { BadRequestError, UnauthorizedError } from '../utils/errors.js';

export interface VerifiedGoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  emailAuthoritative: boolean;
  hostedDomain?: string;
  name: string;
  picture: string;
}

interface GoogleJwk {
  kid: string;
  kty: string;
  n: string;
  e: string;
  alg?: string;
  use?: string;
}

let cachedCerts: { keys: GoogleJwk[]; expiresAt: number } | null = null;

async function fetchGoogleJwks(): Promise<GoogleJwk[]> {
  if (cachedCerts && cachedCerts.expiresAt > Date.now()) {
    return cachedCerts.keys;
  }

  const res = await fetch('https://www.googleapis.com/oauth2/v3/certs');
  if (!res.ok) {
    throw new UnauthorizedError('Unable to fetch Google OAuth certificates');
  }
  const data = (await res.json()) as { keys?: GoogleJwk[] };
  if (!Array.isArray(data.keys) || data.keys.length === 0) {
    throw new UnauthorizedError('Google OAuth certificate payload is invalid');
  }
  cachedCerts = {
    keys: data.keys,
    expiresAt: Date.now() + 60 * 60 * 1000, // cache 1 hour
  };
  return data.keys;
}

export async function verifyGoogleIdToken(idToken: string): Promise<VerifiedGoogleProfile> {
  if (!env.googleOauth.clientId) {
    throw new BadRequestError(
      'Google OAuth is not configured on the server. Add GOOGLE_OAUTH_CLIENT_ID to your environment.',
      'GOOGLE_OAUTH_NOT_CONFIGURED',
    );
  }

  const decodedComplete = jwt.decode(idToken, { complete: true });
  if (!decodedComplete || typeof decodedComplete === 'string') {
    throw new UnauthorizedError('Malformed Google ID token');
  }

  const kid = decodedComplete.header.kid;
  if (!kid) {
    throw new UnauthorizedError('Missing key ID in Google ID token');
  }

  const keys = await fetchGoogleJwks();
  let jwk = keys.find((k) => k.kid === kid);
  if (!jwk) {
    // Force refresh once in case Google rotated signing keys
    cachedCerts = null;
    const freshKeys = await fetchGoogleJwks();
    jwk = freshKeys.find((k) => k.kid === kid);
  }
  if (!jwk) {
    throw new UnauthorizedError('Google signing key not recognized');
  }

  const publicKey = crypto.createPublicKey({
    key: jwk as unknown as Record<string, unknown>,
    format: 'jwk',
  });

  let payload: jwt.JwtPayload;
  try {
    const verified = jwt.verify(idToken, publicKey, {
      algorithms: ['RS256'],
      audience: env.googleOauth.clientId,
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
    });
    if (typeof verified === 'string') {
      throw new UnauthorizedError('Unexpected Google token payload');
    }
    payload = verified;
  } catch {
    throw new UnauthorizedError('Invalid or expired Google ID token');
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  const emailVerified = payload.email_verified === true;
  const hostedDomain =
    typeof payload.hd === 'string' && payload.hd.trim()
      ? payload.hd.trim().toLowerCase()
      : undefined;
  const isGoogleConsumerEmail =
    email.endsWith('@gmail.com') || email.endsWith('@googlemail.com');
  const emailAuthoritative = emailVerified && (isGoogleConsumerEmail || Boolean(hostedDomain));

  if (!sub || !email) {
    throw new UnauthorizedError('Google token is missing subject or email');
  }
  if (!emailVerified) {
    throw new UnauthorizedError('Your Google account email must be verified');
  }

  return {
    sub,
    email,
    emailVerified: true,
    emailAuthoritative,
    hostedDomain,
    name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : email.split('@')[0],
    picture: typeof payload.picture === 'string' ? payload.picture : '',
  };
}
