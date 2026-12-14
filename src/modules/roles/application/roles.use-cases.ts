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
    if (!role) throw new NotFoundError('Rol no encontrado');
    return role;
  }

  /** Para cambiar un rol, el actor debe tener todos sus permisos (y ser SUPER_ADMIN si es ese rol). */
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
    await this.getManageable(actor, id, 'editar este rol');
    const role = await this.roles.update(id, changes);
    if (!role) throw new NotFoundError('Rol no encontrado');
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
    // Los que tiene (se podrían quitar) y los nuevos: el actor debe tenerlos todos.
    assertCanGrantPermissions(actor, [...role.permissions, ...permissions]);
    await this.roles.setPermissions(id, permissions);
    return this.getOrFail(id);
  }
}

@Injectable()
export class DeleteRoleUseCase extends RoleUseCase {
  async execute(actor: Actor, id: string): Promise<void> {
    assertDeletable(await this.getManageable(actor, id, 'eliminar este rol'));
    // Si alguien lo asignó justo ahora, la FK con cascade lo quitaría: aceptable para un panel admin.
    if (!(await this.roles.delete(id)))
      throw new NotFoundError('Rol no encontrado');
  }
}
