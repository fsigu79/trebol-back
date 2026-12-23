import { Injectable, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordHasher, SessionService } from '@nestjs/authentication';
import {
  PASSWORD_HASHER,
  type PasswordHasherPort,
} from '../../application/ports/password-hasher.port.js';
import { SECRET_CIPHER } from '../../application/ports/secret-cipher.port.js';
import type { Env } from '../../../config/env.js';
import { AesSecretCipher } from './aes-secret-cipher.js';
import {
  SESSION_REVOKER,
  type SessionRevokerPort,
} from '../../application/ports/session-revoker.port.js';

/** Adapter: scrypt from @nestjs/authentication (doesn't block the event loop). */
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

/** Adapter: ends all of the user's sessions (cookies), on all their devices. */
@Injectable()
export class CookieSessionRevoker implements SessionRevokerPort {
  constructor(private readonly sessions: SessionService) {}

  revokeAll(userId: string) {
    return this.sessions.revokeAll(userId);
  }
}

/** Security adapters shared by the modules (users, auth, mail settings). */
@Module({
  providers: [
    { provide: PASSWORD_HASHER, useClass: ScryptPasswordHasher },
    { provide: SESSION_REVOKER, useClass: CookieSessionRevoker },
    {
      provide: SECRET_CIPHER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new AesSecretCipher(
          config.get('SETTINGS_ENCRYPTION_KEY', { infer: true }),
        ),
    },
  ],
  exports: [PASSWORD_HASHER, SESSION_REVOKER, SECRET_CIPHER],
})
export class SecurityModule {}
