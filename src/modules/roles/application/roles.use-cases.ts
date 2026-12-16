import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../shared/domain/domain.error.js';
import {
  assertDeletable,
  assertPermissionsEditable,
  assertPermissionsExist,
  normalizeRoleCode,
  type NewRole,
  type Role,
  type RoleChanges,
} from '../domain/role.js';
import {
  ROLE_REPOSITORY,
  type RoleRepository,
} from '../domain/role.repository.js';
import {
  assertCanGrantPermissions,
  assertCanManageRoles,
  type Actor,
} from '../../permissions/domain/access-rules.js';

abstract class RoleUseCase {
  constructor(
    @Inject(ROLE_REPOSITORY) protected readonly roles: RoleRepository,
  ) {}

  protected async getOrFail(id: string): Promise<Role> {
    const role = await this.roles.findById(id);
    if (!role) throw new NotFoundError('Role not found');
    return role;
  }

  /** To change a role, the actor must have all its permissions (and be SUPER_ADMIN if it's that role). */
  protected async getManageable(actor: Actor, id: string, action: string): Promise<Role> {
    const role = await this.getOrFail(id);
    assertCanManageRoles(actor, [role], action);
    return role;
  }
}

@Injectable()
export class ListRolesUseCase extends RoleUseCase {
  execute(): Promise<Role[]> {
    return this.roles.findAll();
  }
}

@Injectable()
export class GetRoleUseCase extends RoleUseCase {
  execute(id: string): Promise<Role> {
    return this.getOrFail(id);
  }
}

@Injectable()
export class CreateRoleUseCase extends RoleUseCase {
  execute(actor: Actor, input: NewRole): Promise<Role> {
    const permissions = [...new Set(input.permissions)];
    assertPermissionsExist(permissions);
    assertCanGrantPermissions(actor, permissions);
    return this.roles.create({
      ...input,
      code: normalizeRoleCode(input.code),
      permissions,
    });
  }
}

@Injectable()
export class UpdateRoleUseCase extends RoleUseCase {
  async execute(actor: Actor, id: string, changes: RoleChanges): Promise<Role> {
    await this.getManageable(actor, id, 'edit this role');
    const role = await this.roles.update(id, changes);
    if (!role) throw new NotFoundError('Role not found');
    return role;
  }
}

@Injectable()
export class SetRolePermissionsUseCase extends RoleUseCase {
  async execute(actor: Actor, id: string, permissionCodes: string[]): Promise<Role> {
    const role = await this.getOrFail(id);
    assertPermissionsEditable(role);
    const permissions = [...new Set(permissionCodes)];
    assertPermissionsExist(permissions);
    // The ones it has (they could be removed) and the new ones: the actor must have them all.
    assertCanGrantPermissions(actor, [...role.permissions, ...permissions]);
    await this.roles.setPermissions(id, permissions);
    return this.getOrFail(id);
  }
}

@Injectable()
export class DeleteRoleUseCase extends RoleUseCase {
  async execute(actor: Actor, id: string): Promise<void> {
    assertDeletable(await this.getManageable(actor, id, 'delete this role'));
    // If someone just assigned it, the cascading FK would remove it: acceptable for an admin panel.
    if (!(await this.roles.delete(id)))
      throw new NotFoundError('Role not found');
  }
}
