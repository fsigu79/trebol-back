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
 * Comprueba email y contraseña. Devuelve el id del usuario, o null si algo falla.
 * Email desconocido, contraseña errónea y usuario inactivo responden igual y tardan
 * lo mismo, para no revelar qué cuentas existen.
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
    // Siempre se verifica un hash (uno ficticio si no hay usuario): mismo tiempo de respuesta.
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
