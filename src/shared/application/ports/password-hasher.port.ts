/** Port for hashing and verifying passwords. The adapter lives in shared/infrastructure/security. */
export interface PasswordHasherPort {
  hash(password: string): Promise<string>;
  /** With an undefined `hash` it verifies against a dummy hash: takes the same time and doesn't reveal whether the user exists. */
  verify(password: string, hash: string | null | undefined): Promise<boolean>;
  needsRehash(hash: string): boolean;
}

export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');
