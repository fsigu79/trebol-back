/**
 * Encrypts what is kept in the database but must not be readable there (SMTP credentials).
 * The key lives outside the database, so a copy of the database alone reveals nothing.
 */
export interface SecretCipherPort {
  /** False when no key is configured: nothing can be encrypted or decrypted. */
  readonly ready: boolean;
  /** Returns an opaque string to store. Throws if there is no key. */
  encrypt(plain: string): string;
  /** Throws if there is no key, the key changed or the value was tampered with. */
  decrypt(stored: string): string;
}

export const SECRET_CIPHER = Symbol('SECRET_CIPHER');
