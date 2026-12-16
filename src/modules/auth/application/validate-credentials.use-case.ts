import { Inject, Injectable } from '@nestjs/common';
import {
  PASSWORD_HASHER,
  type PasswordHasherPort,
} from '../../../shared/application/ports/password-hasher.port.js';
import { normalizeEmail } from '../../users/domain/user.js';
import {
  AUTH_USER_REPOSITORY,
  type AuthUserRepository,
} from '../domain/auth-user.repository.js';

/**
 * Checks email and password. Returns the user id, or null if anything fails.
 * Unknown email, wrong password and inactive user respond the same and take
 * the same time, so as not to reveal which accounts exist.
 */
@Injectable()
export class ValidateCredentialsUseCase {
  constructor(
    @Inject(AUTH_USER_REPOSITORY) private readonly users: AuthUserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasherPort,
  ) {}

  async execute(email: string, password: string): Promise<string | null> {
    const found = await this.users.findCredentialsByEmail(
      normalizeEmail(email),
    );
    // A hash is always verified (a dummy one if there's no user): same response time.
    const valid = await this.hasher.verify(password, found?.passwordHash);
    if (!valid || !found || !found.isActive) return null;

    if (this.hasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(
        found.userId,
        await this.hasher.hash(password),
      );
    }
    await this.users.recordLogin(found.userId);
    return found.userId;
  }
}
