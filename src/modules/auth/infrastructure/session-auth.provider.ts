import { Inject, Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import type { AuthUser } from '../domain/auth-user.js';
import {
  AUTH_USER_REPOSITORY,
  type AuthUserRepository,
} from '../domain/auth-user.repository.js';

/**
 * Autentica con la cookie de sesión (`__Host-sid`, HttpOnly). La sesión solo guarda el id del
 * usuario: roles y permisos se leen de la base en cada petición, así un cambio de rol o una
 * desactivación rige de inmediato.
 */
@Injectable()
export class SessionAuthProvider extends SessionCookieProvider<AuthUser> {
  constructor(
    @Inject(AUTH_USER_REPOSITORY) private readonly users: AuthUserRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected validate({ userId }: SessionRecord) {
    return this.users.findActiveById(userId); // null (borrado o inactivo) => 401
  }
}
