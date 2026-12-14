/**
 * Cierra todas las sesiones de un usuario, p. ej. al desactivarlo o al cambiar su contraseña.
 * Rige en la siguiente petición: cada una valida la sesión contra la base.
 */
export interface SessionRevokerPort {
  revokeAll(userId: string): Promise<void>;
}

export const SESSION_REVOKER = Symbol('SESSION_REVOKER');
