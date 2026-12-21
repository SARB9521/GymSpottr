import crypto from 'node:crypto';
import type { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';

export interface JwtUserPayload {
  userId: string;
  gymId: string;
  role: Role;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Generate a prefixed uppercase alphanumeric code (e.g., GYM-A1B2C3). */
export function generateCode(prefix: string, length = 6): string {
  const bytes = crypto.randomBytes(length);
  let suffix = '';
  for (let i = 0; i < length; i++) {
    const byte = bytes[i] ?? 0;
    suffix += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return `${prefix}-${suffix}`;
}

/** Return JWT_SECRET from environment or throw a configuration error. */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not set.');
  }
  return secret;
}

/** Sign a 7-day JWT for an authenticated user. */
export function signAuthToken(payload: JwtUserPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

/** Normalize an Express v5 route param (string | string[] | undefined) to string. */
export function getRouteParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

/** Omit passwordHash from a user record before sending in HTTP responses. */
export function sanitizeUser<T extends { passwordHash: string }>(
  user: T,
): Omit<T, 'passwordHash'> {
  const { passwordHash: _passwordHash, ...safeUser } = user;
  return safeUser;
}

const SAFE_IMAGE_URL_REGEX =
  /^(https?:\/\/[^\s]+|\/equipment\/[a-z0-9._-]+\.(jpg|jpeg|png|webp)|data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+)$/i;

/** Validate an uploaded base64 image data URI or safe relative/https image path. */
export function sanitizeImageUrl(raw: unknown): { value: string | null; valid: boolean } {
  if (raw === undefined || raw === null) return { value: null, valid: true };
  if (typeof raw !== 'string') return { value: null, valid: false };
  const trimmed = raw.trim();
  if (!trimmed) return { value: null, valid: true };
  if (!SAFE_IMAGE_URL_REGEX.test(trimmed)) return { value: null, valid: false };
  return { value: trimmed, valid: true };
}

/** Normalize an Indian 10-digit mobile number (with optional +91/91 prefix) to +91XXXXXXXXXX. */
export function normalizeIndianPhone(rawPhone: string): string | null {
  const digitsOnly = rawPhone.replace(/\D/g, '');
  const tenDigits =
    digitsOnly.startsWith('91') && digitsOnly.length === 12
      ? digitsOnly.slice(2)
      : digitsOnly;
  if (!/^[6-9]\d{9}$/.test(tenDigits)) {
    return null;
  }
  return `+91${tenDigits}`;
}
