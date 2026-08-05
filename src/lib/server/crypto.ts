import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '$env/dynamic/private';

const algorithm = 'aes-256-gcm';
const keyVersion = env.FIELD_ENCRYPTION_KEY_VERSION || 'v1';

function key() {
  const encoded = env.FIELD_ENCRYPTION_KEY;
  if (!encoded) throw new Error('FIELD_ENCRYPTION_KEY is not configured');
  const value = Buffer.from(encoded, 'base64');
  if (value.length !== 32) throw new Error('FIELD_ENCRYPTION_KEY must be a base64-encoded 32-byte key');
  return value;
}

/** Server-only envelope encryption. Store FIELD_ENCRYPTION_KEY in a KMS-backed secret. */
export function encryptField(value: string | null | undefined) {
  if (value == null || value === '') return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv(algorithm, key(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `${keyVersion}.${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${ciphertext.toString('base64url')}`;
}

export function decryptField(payload: string | null | undefined) {
  if (!payload) return null;
  const [, ivPart, tagPart, cipherPart] = payload.split('.');
  if (!ivPart || !tagPart || !cipherPart) throw new Error('Invalid encrypted field payload');
  const decipher = createDecipheriv(algorithm, key(), Buffer.from(ivPart, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(cipherPart, 'base64url')), decipher.final()]).toString('utf8');
}

export function tryEncryptField(value: string | null | undefined) {
  try { return encryptField(value); } catch { return null; }
}
