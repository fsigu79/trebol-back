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
 * The actor must have scope over the user: all the permissions of their current roles
 * (so nobody changes a SUPER_ADMIN's password or deactivates them without being one). Returns the user.
 */
async function loadManageable(
  users: UserRepository,
  actor: Actor,
  id: string,
): Promise<User> {
  const user = await users.findById(id);
  if (!user) throw new NotFoundError('User not found');
  const grants = await users.findRoleGrants(user.roles.map((role) => role.id));
  assertCanManageRoles(actor, grants, 'manage this user');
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
    if (!user) throw new NotFoundError('User not found');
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
    assertCanManageRoles(actor, await this.users.findRoleGrants(roleIds), 'assign those roles');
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
    if (changes.isActive === false) assertNotSelf(actor.id, id, 'deactivate');
    // Editing yourself (name, phone) is always allowed; someone else, only with scope over them.
    if (actor.id !== id) await loadManageable(this.users, actor, id);
    const user = await this.users.update(id, {
      ...changes,
      ...(changes.email !== undefined && {
        email: normalizeEmail(changes.email),
      }),
    });
    if (!user) throw new NotFoundError('User not found');
    // A deactivated user loses their sessions; their access token stops working on the next
    // request because the user is loaded (and isActive checked) on every request.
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
    assertNotSelf(actor.id, id, 'change the roles of');
    await loadManageable(this.users, actor, id); // their current roles (the ones that would be removed)
    const unique = [...new Set(roleIds)];
    assertCanManageRoles(actor, await this.users.findRoleGrants(unique), 'assign those roles');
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
    if (!updated) throw new NotFoundError('User not found');
    await this.sessions.revokeAll(id);
  }
}

@Injectable()
export class DeleteUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async execute(actor: Actor, id: string): Promise<void> {
    assertNotSelf(actor.id, id, 'delete');
    await loadManageable(this.users, actor, id);
    // The cascading FK also deletes their roles and sessions.
    if (!(await this.users.delete(id)))
      throw new NotFoundError('User not found');
  }
}
