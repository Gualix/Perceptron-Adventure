import crypto from 'node:crypto';
import { hash as argon2Hash, verify as argon2Verify } from '@node-rs/argon2';
import * as OTPAuth from 'otpauth';

/**
 * Vetted cryptographic helpers for E10 authentication & TOTP MFA.
 * Zero custom crypto: relies strictly on @node-rs/argon2 (Argon2id),
 * otpauth (RFC 6238 TOTP), and Node's standard OpenSSL-backed node:crypto primitives.
 */

const ARGON2_OPTIONS = {
  algorithm: 2, // Argon2id (@node-rs/argon2 numeric constant; avoids const enum under isolatedModules)
  memoryCost: 19_456, // 19 MiB (OWASP baseline)
  timeCost: 2,
  parallelism: 1,
} as const;

let dummyHashPromise: Promise<string> | null = null;

function getDummyPasswordHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = argon2Hash(
      'perceptron-anti-enumeration-dummy-password-value',
      ARGON2_OPTIONS
    );
  }
  return dummyHashPromise;
}

export async function hashPassword(password: string): Promise<string> {
  return argon2Hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(
  storedHash: string,
  candidatePassword: string
): Promise<boolean> {
  try {
    return await argon2Verify(storedHash, candidatePassword);
  } catch {
    return false;
  }
}

/**
 * Executes an Argon2id verification against a dummy hash when an account does not exist
 * so response latency does not reveal whether a username is registered.
 */
export async function verifyDummyPassword(candidatePassword: string): Promise<void> {
  const dummy = await getDummyPasswordHash();
  await verifyPassword(dummy, candidatePassword);
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function hashOpaqueToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function deriveAes256Key(keyMaterial: string): Buffer {
  return crypto.createHash('sha256').update(keyMaterial, 'utf8').digest();
}

export function encryptSecret(plaintext: string, keyMaterial: string): string {
  const key = deriveAes256Key(keyMaterial);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1.${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptSecret(ciphertext: string, keyMaterial: string): string {
  const parts = ciphertext.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Invalid encrypted secret format.');
  }
  const key = deriveAes256Key(keyMaterial);
  const iv = Buffer.from(parts[1]!, 'base64url');
  const authTag = Buffer.from(parts[2]!, 'base64url');
  const encrypted = Buffer.from(parts[3]!, 'base64url');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

export function generateTotpSecretBase32(): string {
  return new OTPAuth.Secret({ size: 20 }).base32;
}

export function createTotp(username: string, base32Secret: string): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: 'PERCEPTRON',
    label: username,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(base32Secret),
  });
}

export function verifyTotpCode(input: {
  readonly username: string;
  readonly base32Secret: string;
  readonly code: string;
  readonly lastUsedStep: number | null;
  readonly timestampMs?: number;
}): { readonly valid: true; readonly step: number } | { readonly valid: false } {
  const cleaned = input.code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleaned)) {
    return { valid: false };
  }
  const totp = createTotp(input.username, input.base32Secret);
  const now = input.timestampMs ?? Date.now();
  const delta = totp.validate({ token: cleaned, window: 1, timestamp: now });
  if (delta === null) {
    return { valid: false };
  }
  const currentStep = Math.floor(now / 1000 / totp.period) + delta;
  if (input.lastUsedStep !== null && currentStep <= input.lastUsedStep) {
    // Reject TOTP replay within the same or older time step
    return { valid: false };
  }
  return { valid: true, step: currentStep };
}

export function generateRecoveryCodes(count = 8): string[] {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const bytes = crypto.randomBytes(12);
    let raw = '';
    for (let j = 0; j < 12; j += 1) {
      raw += alphabet[bytes[j]! % alphabet.length];
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`);
  }
  return codes;
}

export function normalizeRecoveryCode(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}
