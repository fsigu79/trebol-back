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
import {
  assertCanManageRoles,
  type Actor,
} from '../../permissions/domain/access-rules.js';

/**
 * El actor debe tener alcance sobre el usuario: todos los permisos de sus roles actuales
 * (así nadie cambia la contraseña de un SUPER_ADMIN ni lo desactiva sin serlo). Devuelve el usuario.
 */
async function loadManageable(
  users: UserRepository,
  actor: Actor,
  id: string,
): Promise<User> {
  const user = await users.findById(id);
  if (!user) throw new NotFoundError('Usuario no encontrado');
  const grants = await users.findRoleGrants(user.roles.map((role) => role.id));
  assertCanManageRoles(actor, grants, 'gestionar a este usuario');
  return user;
}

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

  async execute(actor: Actor, { password, ...input }: CreateUserInput): Promise<User> {
    const roleIds = [...new Set(input.roleIds)];
    assertCanManageRoles(actor, await this.users.findRoleGrants(roleIds), 'asignar esos roles');
    return this.users.create({
      ...input,
      email: normalizeEmail(input.email),
      passwordHash: await this.hasher.hash(password),
      isActive: input.isActive ?? true,
      roleIds,
    });
  }
}

@Injectable()
export class UpdateUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(SESSION_REVOKER) private readonly sessions: SessionRevokerPort,
  ) {}

  async execute(actor: Actor, id: string, changes: UserChanges): Promise<User> {
    if (changes.isActive === false) assertNotSelf(actor.id, id, 'desactivar');
    // Editarse a uno mismo (nombre, teléfono) siempre se puede; a otro, solo con alcance sobre él.
    if (actor.id !== id) await loadManageable(this.users, actor, id);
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

  async execute(actor: Actor, id: string, roleIds: string[]): Promise<User> {
    assertNotSelf(actor.id, id, 'cambiar los roles de');
    await loadManageable(this.users, actor, id); // sus roles actuales (los que se quitarían)
    const unique = [...new Set(roleIds)];
    assertCanManageRoles(actor, await this.users.findRoleGrants(unique), 'asignar esos roles');
    await this.users.setRoles(id, unique);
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

  async execute(actor: Actor, id: string, newPassword: string): Promise<void> {
    await loadManageable(this.users, actor, id);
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

  async execute(actor: Actor, id: string): Promise<void> {
    assertNotSelf(actor.id, id, 'eliminar');
    await loadManageable(this.users, actor, id);
    // La FK con cascade borra también sus roles y sesiones.
    if (!(await this.users.delete(id)))
      throw new NotFoundError('Usuario no encontrado');
  }
}
