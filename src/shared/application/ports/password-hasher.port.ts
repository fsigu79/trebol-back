/** Puerto para hashear y verificar contraseñas. El adaptador vive en shared/infrastructure/security. */
export interface PasswordHasherPort {
  hash(password: string): Promise<string>;
  /** Con `hash` indefinido verifica contra un hash ficticio: tarda lo mismo y no revela si el usuario existe. */
  verify(password: string, hash: string | null | undefined): Promise<boolean>;
  needsRehash(hash: string): boolean;
}

export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');
