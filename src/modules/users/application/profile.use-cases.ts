import { Inject, Injectable } from '@nestjs/common';
import {
  PASSWORD_HASHER,
  type PasswordHasherPort,
} from '../../../shared/application/ports/password-hasher.port.js';
import {
  SESSION_REVOKER,
  type SessionRevokerPort,
} from '../../../shared/application/ports/session-revoker.port.js';
import {
  BusinessRuleError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import type { User } from '../domain/user.js';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../domain/user.repository.js';

export interface ProfileChanges {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  avatarUrl?: string | null;
}

/** The user edits their own data: never their email, status or roles. */
@Injectable()
export class UpdateMyProfileUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async execute(userId: string, changes: ProfileChanges): Promise<User> {
    const user = await this.users.update(userId, changes);
    if (!user) throw new NotFoundError('User not found');
    return user;
  }
}

@Injectable()
export class ChangeMyPasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasherPort,
    @Inject(SESSION_REVOKER) private readonly sessions: SessionRevokerPort,
  ) {}

  async execute(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const hash = await this.users.findPasswordHash(userId);
    if (!(await this.hasher.verify(currentPassword, hash))) {
      throw new BusinessRuleError('The current password is incorrect');
    }
    if (currentPassword === newPassword) {
      throw new BusinessRuleError(
        'The new password must be different from the current one',
      );
    }
    await this.users.updatePasswordHash(
      userId,
      await this.hasher.hash(newPassword),
    );
    // Ends the sessions on other devices: the client must sign in again.
    await this.sessions.revokeAll(userId);
  }
}
