import { Inject, Injectable } from '@nestjs/common';
import {
  PERMISSION_REPOSITORY,
  type Permission,
  type PermissionRepository,
} from '../domain/permission.js';

export interface PermissionGroup {
  module: string;
  permissions: Permission[];
}

/** Lists the catalog grouped by module, ready to render the role form checkboxes. */
@Injectable()
export class ListPermissionsUseCase {
  constructor(
    @Inject(PERMISSION_REPOSITORY)
    private readonly permissions: PermissionRepository,
  ) {}

  async execute(): Promise<PermissionGroup[]> {
    const all = await this.permissions.findAll();
    const groups = new Map<string, Permission[]>();
    for (const p of all) {
      groups.set(p.module, [...(groups.get(p.module) ?? []), p]);
    }
    return [...groups].map(([module, permissions]) => ({
      module,
      permissions,
    }));
  }
}
