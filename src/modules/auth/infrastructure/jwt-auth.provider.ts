import { Inject, Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import type { AuthUser } from '../domain/auth-user.js';
import {
  AUTH_USER_REPOSITORY,
  type AuthUserRepository,
} from '../domain/auth-user.repository.js';

/**
 * Autentica `Authorization: Bearer <jwt>`. El token solo lleva el id (`sub`):
 * roles y permisos se leen de la base en cada petición.
 */
@Injectable()
export class JwtAuthProvider extends JwtBearerProvider<AuthUser> {
  constructor(
    @Inject(AUTH_USER_REPOSITORY) private readonly users: AuthUserRepository,
    registry: AuthenticationRegistry,
  ) {
    super(); // verifica con las opciones `accessToken` del módulo
    registry.registerProvider(this);
  }

  protected validate({ sub }: JwtClaims) {
    return sub ? this.users.findActiveById(sub) : null; // null (borrado o inactivo) => 401
  }
}
