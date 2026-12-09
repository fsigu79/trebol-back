import type { AuthUser } from '../domain/auth-user.js';

/** Tipa `@CurrentUser()` y `AuthenticationContext.user` con nuestro AuthUser. */
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
  }
}
