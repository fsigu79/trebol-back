import { Injectable, Module } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import {
  PASSWORD_HASHER,
  type PasswordHasherPort,
} from '../../application/ports/password-hasher.port.js';
import {
  SESSION_REVOKER,
  type SessionRevokerPort,
} from '../../application/ports/session-revoker.port.js';

/** Adaptador: scrypt de @nestjs/authentication (no bloquea el event loop). */
@Injectable()
export class ScryptPasswordHasher implements PasswordHasherPort {
  constructor(private readonly hasher: PasswordHasher) {}

  hash(password: string) {
    return this.hasher.hash(password);
  }

  verify(password: string, hash: string | null | undefined) {
    return this.hasher.verify(password, hash);
  }

  needsRehash(hash: string) {
    return this.hasher.needsRehash(hash);
  }
}

/** Adaptador: revoca todas las familias de refresh tokens del usuario. */
@Injectable()
export class TokenSessionRevoker implements SessionRevokerPort {
  constructor(private readonly tokens: TokenService) {}

  revokeAll(userId: string) {
    return this.tokens.revokeAll(userId);
  }
}

/** Adaptadores de seguridad compartidos por los módulos (users, auth). */
@Module({
  providers: [
    { provide: PASSWORD_HASHER, useClass: ScryptPasswordHasher },
    { provide: SESSION_REVOKER, useClass: TokenSessionRevoker },
  ],
  exports: [PASSWORD_HASHER, SESSION_REVOKER],
})
export class SecurityModule {}
