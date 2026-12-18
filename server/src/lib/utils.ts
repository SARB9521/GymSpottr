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
