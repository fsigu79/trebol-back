import { Module } from '@nestjs/common';
import { SecurityModule } from '../../shared/infrastructure/security/security.module.js';
import { ValidateCredentialsUseCase } from './application/validate-credentials.use-case.js';
import { AUTH_USER_REPOSITORY } from './domain/auth-user.repository.js';
import { AuthController } from './infrastructure/auth.controller.js';
import { DrizzleAuthUserRepository } from './infrastructure/drizzle-auth-user.repository.js';
import { DrizzleSessionStore } from './infrastructure/drizzle-session.store.js';
import { LoginAttemptLimiter } from './infrastructure/login-attempt.limiter.js';
import { PermissionPolicy } from './infrastructure/permission.policy.js';
import { SessionAuthProvider } from './infrastructure/session-auth.provider.js';

/**
 * Login y logout con cookie de sesión; el proveedor que carga el usuario en cada petición,
 * el almacén de sesiones y la política de permisos que usa @RequirePermission().
 */
@Module({
  imports: [SecurityModule],
  controllers: [AuthController],
  providers: [
    { provide: AUTH_USER_REPOSITORY, useClass: DrizzleAuthUserRepository },
    ValidateCredentialsUseCase,
    SessionAuthProvider,
    DrizzleSessionStore,
    { provide: LoginAttemptLimiter, useFactory: () => new LoginAttemptLimiter() },
    PermissionPolicy,
  ],
})
export class AuthModule {}
