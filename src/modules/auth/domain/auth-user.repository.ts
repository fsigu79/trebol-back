import type { AuthUser, Credentials } from './auth-user.js';

/** Read port needed by authentication. */
export interface AuthUserRepository {
  /** The user with their roles and permissions, or null if missing or inactive. */
  findActiveById(id: string): Promise<AuthUser | null>;
  findCredentialsByEmail(email: string): Promise<Credentials | null>;
  recordLogin(userId: string): Promise<void>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
}

export const AUTH_USER_REPOSITORY = Symbol('AUTH_USER_REPOSITORY');
