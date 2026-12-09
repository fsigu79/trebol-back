import { Injectable, Logger, type ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationProvider,
  AuthenticationRegistry,
} from '@nestjs/authentication';
import type { Env } from '../../../config/env.js';
import { SUPER_ADMIN_ROLE } from '../../permissions/domain/permission-catalog.js';
import type { AuthUser } from '../domain/auth-user.js';

/** El usuario con el que entran las peticiones sin token mientras el bypass está activo. */
export const DEV_BYPASS_USER: AuthUser = {
  id: '00000000-0000-4000-8000-000000000000',
  email: 'dev@localhost',
  firstName: 'Acceso',
  lastName: 'directo (desarrollo)',
  avatarUrl: null,
  roles: [SUPER_ADMIN_ROLE],
  permissions: [],
};

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * SOLO DESARROLLO (`AUTH_DEV_BYPASS=true`, prohibido en producción por env.ts).
 * Corre después del JWT: una petición con token válido sigue usando su usuario real;
 * una sin token, si viene de esta misma máquina, entra como SUPER_ADMIN.
 * Un token inválido sigue dando 401 (el proveedor JWT lo rechaza antes).
 */
@Injectable()
export class DevBypassAuthProvider extends AuthenticationProvider<AuthUser> {
  constructor(config: ConfigService<Env, true>, registry: AuthenticationRegistry) {
    super();
    if (!config.get('AUTH_DEV_BYPASS', { infer: true })) return;
    registry.registerProvider(this, { order: 100 });
    new Logger('Auth').warn(
      'AUTH_DEV_BYPASS activo: las peticiones locales sin token entran como SUPER_ADMIN. Solo para desarrollo.',
    );
  }

  authenticate(context: ExecutionContext) {
    if (context.getType() !== 'http') return null;
    const request = context
      .switchToHttp()
      .getRequest<{ socket?: { remoteAddress?: string } }>();
    return LOOPBACK.has(request.socket?.remoteAddress ?? '')
      ? { user: DEV_BYPASS_USER }
      : null;
  }
}
