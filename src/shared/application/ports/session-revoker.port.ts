/**
 * Cierra las sesiones (refresh tokens) de un usuario, p. ej. al desactivarlo
 * o al cambiar su contraseña. Los access tokens ya emitidos expiran solos (15 min).
 */
export interface SessionRevokerPort {
  revokeAll(userId: string): Promise<void>;
}

export const SESSION_REVOKER = Symbol('SESSION_REVOKER');
