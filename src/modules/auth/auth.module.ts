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
 * Login and logout with a session cookie; the provider that loads the user on each request,
 * the session store and the permission policy used by @RequirePermission().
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
