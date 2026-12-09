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

/** El usuario edita sus propios datos: nunca su email, estado ni roles. */
@Injectable()
export class UpdateMyProfileUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async execute(userId: string, changes: ProfileChanges): Promise<User> {
    const user = await this.users.update(userId, changes);
    if (!user) throw new NotFoundError('Usuario no encontrado');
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
      throw new BusinessRuleError('La contraseña actual no es correcta');
    }
    if (currentPassword === newPassword) {
      throw new BusinessRuleError(
        'La nueva contraseña debe ser distinta de la actual',
      );
    }
    await this.users.updatePasswordHash(
      userId,
      await this.hasher.hash(newPassword),
    );
    // Cierra las sesiones en otros dispositivos: el cliente debe volver a iniciar sesión.
    await this.sessions.revokeAll(userId);
  }
}
