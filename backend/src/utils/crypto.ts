import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 12;
// Precomputed BCrypt hash used for constant-time mitigation when an account doesn't exist
const DUMMY_BCRYPT_HASH = bcrypt.hashSync('Monolith!TimingMitigation#2026', BCRYPT_ROUNDS);

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

export async function dummyVerifyPassword(plainPassword: string): Promise<void> {
  await bcrypt.compare(plainPassword, DUMMY_BCRYPT_HASH);
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function hmacSha256Hex(secret: string, value: string): string {
  return crypto.createHmac('sha256', secret).update(value, 'utf8').digest('hex');
}

export function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createSignedCsrfToken(secret: string): string {
  const nonce = crypto.randomBytes(24).toString('base64url');
  const sig = hmacSha256Hex(secret, nonce);
  return `${nonce}.${sig}`;
}

export function verifySignedCsrfToken(secret: string, token: string): boolean {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) {
    return false;
  }
  const nonce = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!nonce || !sig) {
    return false;
  }
  const expectedSig = hmacSha256Hex(secret, nonce);
  return safeEqualString(sig, expectedSig);
}
