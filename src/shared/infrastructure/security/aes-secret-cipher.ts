import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import type { SecretCipherPort } from '../../application/ports/secret-cipher.port.js';

const VERSION = 'v1';
const IV_BYTES = 12;

/**
 * AES-256-GCM: confidential and authenticated (a changed byte or a different key fails to
 * decrypt instead of returning garbage). The 256-bit key is the SHA-256 of the configured
 * secret. Stored as `v1.<iv>.<tag>.<ciphertext>`, each part base64url.
 */
export class AesSecretCipher implements SecretCipherPort {
  private readonly key: Buffer | null;

  constructor(secret: string | undefined) {
    this.key = secret
      ? createHash('sha256').update(secret, 'utf8').digest()
      : null;
  }

  get ready(): boolean {
    return this.key !== null;
  }

  encrypt(plain: string): string {
    const key = this.requireKey();
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    return [VERSION, iv, cipher.getAuthTag(), data]
      .map((part) =>
        typeof part === 'string' ? part : part.toString('base64url'),
      )
      .join('.');
  }

  decrypt(stored: string): string {
    const key = this.requireKey();
    const [version, iv, tag, data] = stored.split('.');
    if (version !== VERSION || !iv || !tag || data === undefined) {
      throw new Error('Unrecognized encrypted value');
    }
    const decipher = createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(iv, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(data, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }

  private requireKey(): Buffer {
    if (!this.key) throw new Error('SETTINGS_ENCRYPTION_KEY is not configured');
    return this.key;
  }
}
