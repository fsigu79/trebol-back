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
 * Authenticates with the session cookie (`__Host-sid`, HttpOnly). The session only stores the user
 * id: roles and permissions are read from the database on each request, so a role change or a
 * deactivation takes effect immediately.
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
    return this.users.findActiveById(userId); // null (deleted or inactive) => 401
  }
}
