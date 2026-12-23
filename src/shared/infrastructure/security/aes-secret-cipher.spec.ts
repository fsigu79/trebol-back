import { describe, expect, it } from 'vitest';
import { AesSecretCipher } from './aes-secret-cipher.js';

const SECRET = 'a-test-secret-that-is-long-enough-for-the-key';

describe('AesSecretCipher', () => {
  it('decrypts what it encrypted, and never stores the plain text', () => {
    const cipher = new AesSecretCipher(SECRET);
    const stored = cipher.encrypt('{"password":"s3cret"}');

    expect(stored).not.toContain('s3cret');
    expect(stored.startsWith('v1.')).toBe(true);
    expect(cipher.decrypt(stored)).toBe('{"password":"s3cret"}');
  });

  it('uses a new IV each time', () => {
    const cipher = new AesSecretCipher(SECRET);
    expect(cipher.encrypt('same')).not.toBe(cipher.encrypt('same'));
  });

  it('fails with another key or a tampered value', () => {
    const stored = new AesSecretCipher(SECRET).encrypt('value');
    expect(() =>
      new AesSecretCipher(`${SECRET}-other`).decrypt(stored),
    ).toThrow();

    const parts = stored.split('.');
    parts[3] = Buffer.from('tampered').toString('base64url');
    expect(() =>
      new AesSecretCipher(SECRET).decrypt(parts.join('.')),
    ).toThrow();
  });

  it('is not ready without a key', () => {
    const cipher = new AesSecretCipher(undefined);
    expect(cipher.ready).toBe(false);
    expect(() => cipher.encrypt('value')).toThrow(/SETTINGS_ENCRYPTION_KEY/);
  });
});
