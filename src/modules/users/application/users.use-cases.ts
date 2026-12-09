import { Inject, Injectable } from '@nestjs/common';
import {
  PASSWORD_HASHER,
  type PasswordHasherPort,
} from '../../../shared/application/ports/password-hasher.port.js';
import {
  SESSION_REVOKER,
  type SessionRevokerPort,
} from '../../../shared/application/ports/session-revoker.port.js';
import { NotFoundError } from '../../../shared/domain/domain.error.js';
import type { Page, PageQuery } from '../../../shared/domain/pagination.js';
import {
  assertNotSelf,
  normalizeEmail,
  type User,
  type UserChanges,
  type UserFilter,
} from '../domain/user.js';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../domain/user.repository.js';

export interface CreateUserInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  avatarUrl?: string | null;
  isActive?: boolean;
  roleIds: string[];
}

@Injectable()
export class ListUsersUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  execute(query: PageQuery & UserFilter): Promise<Page<User>> {
    return this.users.list(query);
  }
}

@Injectable()
export class GetUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async execute(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundError('Usuario no encontrado');
    return user;
  }
}

@Injectable()
export class CreateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasherPort,
  ) {}

  async execute({ password, ...input }: CreateUserInput): Promise<User> {
    return this.users.create({
      ...input,
      email: normalizeEmail(input.email),
      passwordHash: await this.hasher.hash(password),
      isActive: input.isActive ?? true,
      roleIds: [...new Set(input.roleIds)],
    });
  }
}

@Injectable()
export class UpdateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(SESSION_REVOKER) private readonly sessions: SessionRevokerPort,
  ) {}

  async execute(
    actorId: string,
    id: string,
    changes: UserChanges,
  ): Promise<User> {
    if (changes.isActive === false) assertNotSelf(actorId, id, 'desactivar');
    const user = await this.users.update(id, {
      ...changes,
      ...(changes.email !== undefined && {
        email: normalizeEmail(changes.email),
      }),
    });
    if (!user) throw new NotFoundError('Usuario no encontrado');
    // Un usuario desactivado pierde sus sesiones; su access token deja de valer en la siguiente
    // petición porque el usuario se carga (y se comprueba isActive) en cada request.
    if (changes.isActive === false) await this.sessions.revokeAll(id);
    return user;
  }
}

@Injectable()
export class AssignUserRolesUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async execute(actorId: string, id: string, roleIds: string[]): Promise<User> {
    assertNotSelf(actorId, id, 'cambiar los roles de');
    if (!(await this.users.findById(id)))
      throw new NotFoundError('Usuario no encontrado');
    await this.users.setRoles(id, [...new Set(roleIds)]);
    return (await this.users.findById(id))!;
  }
}

@Injectable()
export class ResetUserPasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasherPort,
    @Inject(SESSION_REVOKER) private readonly sessions: SessionRevokerPort,
  ) {}

  async execute(id: string, newPassword: string): Promise<void> {
    const updated = await this.users.updatePasswordHash(
      id,
      await this.hasher.hash(newPassword),
    );
    if (!updated) throw new NotFoundError('Usuario no encontrado');
    await this.sessions.revokeAll(id);
  }
}

@Injectable()
export class DeleteUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async execute(actorId: string, id: string): Promise<void> {
    assertNotSelf(actorId, id, 'eliminar');
    // La FK con cascade borra también sus roles y refresh tokens.
    if (!(await this.users.delete(id)))
      throw new NotFoundError('Usuario no encontrado');
  }
}
