import type { AuthUser } from '../domain/auth-user.js';

/** Types `@CurrentUser()` and `AuthenticationContext.user` with our AuthUser. */
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
  }
}
