import { Module } from '@nestjs/common';
import { SecurityModule } from '../../shared/infrastructure/security/security.module.js';
import { ValidateCredentialsUseCase } from './application/validate-credentials.use-case.js';
import { AUTH_USER_REPOSITORY } from './domain/auth-user.repository.js';
import { AuthController } from './infrastructure/auth.controller.js';
import { DevBypassAuthProvider } from './infrastructure/dev-bypass-auth.provider.js';
import { DrizzleAuthUserRepository } from './infrastructure/drizzle-auth-user.repository.js';
import { DrizzleRefreshTokenStore } from './infrastructure/drizzle-refresh-token.store.js';
import { JwtAuthProvider } from './infrastructure/jwt-auth.provider.js';
import { PermissionPolicy } from './infrastructure/permission.policy.js';

/**
 * Login, refresh y logout; el proveedor JWT que carga el usuario en cada petición,
 * el almacén de refresh tokens y la política de permisos que usa @RequirePermission().
 */
@Module({
  imports: [SecurityModule],
  controllers: [AuthController],
  providers: [
    { provide: AUTH_USER_REPOSITORY, useClass: DrizzleAuthUserRepository },
    ValidateCredentialsUseCase,
    JwtAuthProvider,
    DevBypassAuthProvider, // no hace nada salvo con AUTH_DEV_BYPASS=true (solo desarrollo)
    DrizzleRefreshTokenStore,
    PermissionPolicy,
  ],
})
export class AuthModule {}
