/**
 * Ends all of a user's sessions, e.g. when deactivating them or changing their password.
 * Takes effect on the next request: each one validates the session against the database.
 */
export interface SessionRevokerPort {
  revokeAll(userId: string): Promise<void>;
}

export const SESSION_REVOKER = Symbol('SESSION_REVOKER');
