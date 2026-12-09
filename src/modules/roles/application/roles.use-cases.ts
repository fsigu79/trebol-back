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

abstract class RoleUseCase {
  constructor(
    @Inject(ROLE_REPOSITORY) protected readonly roles: RoleRepository,
  ) {}

  protected async getOrFail(id: string): Promise<Role> {
    const role = await this.roles.findById(id);
    if (!role) throw new NotFoundError('Rol no encontrado');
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
  execute(input: NewRole): Promise<Role> {
    const permissions = [...new Set(input.permissions)];
    assertPermissionsExist(permissions);
    return this.roles.create({
      ...input,
      code: normalizeRoleCode(input.code),
      permissions,
    });
  }
}

@Injectable()
export class UpdateRoleUseCase extends RoleUseCase {
  async execute(id: string, changes: RoleChanges): Promise<Role> {
    const role = await this.roles.update(id, changes);
    if (!role) throw new NotFoundError('Rol no encontrado');
    return role;
  }
}

@Injectable()
export class SetRolePermissionsUseCase extends RoleUseCase {
  async execute(id: string, permissionCodes: string[]): Promise<Role> {
    const role = await this.getOrFail(id);
    assertPermissionsEditable(role);
    const permissions = [...new Set(permissionCodes)];
    assertPermissionsExist(permissions);
    await this.roles.setPermissions(id, permissions);
    return this.getOrFail(id);
  }
}

@Injectable()
export class DeleteRoleUseCase extends RoleUseCase {
  async execute(id: string): Promise<void> {
    assertDeletable(await this.getOrFail(id));
    // Si alguien lo asignó justo ahora, la FK con cascade lo quitaría: aceptable para un panel admin.
    if (!(await this.roles.delete(id)))
      throw new NotFoundError('Rol no encontrado');
  }
}
