import type { AuthUser, Credentials } from './auth-user.js';

/** Puerto de lectura que necesita la autenticación. */
export interface AuthUserRepository {
  /** El usuario con sus roles y permisos, o null si no existe o está inactivo. */
  findActiveById(id: string): Promise<AuthUser | null>;
  findCredentialsByEmail(email: string): Promise<Credentials | null>;
  recordLogin(userId: string): Promise<void>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
}

export const AUTH_USER_REPOSITORY = Symbol('AUTH_USER_REPOSITORY');
