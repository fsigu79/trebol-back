import { Injectable } from '@nestjs/common';
import type { PermissionSection } from '../domain/permission.js';
import {
  ALL_PERMISSIONS,
  PERMISSION_ACTIONS,
  PERMISSION_SECTIONS,
} from '../domain/permission-catalog.js';

/**
 * The catalog as the role editor's matrix: sections → modules → permissions, in menu order
 * and, within a module, in column order (access, create, update, delete, special).
 * It comes from code, the same source the seed syncs to the database.
 */
@Injectable()
export class ListPermissionsUseCase {
  execute(): PermissionSection[] {
    const column = (action: string) => PERMISSION_ACTIONS.indexOf(action as never);
    return PERMISSION_SECTIONS.map((section) => ({
      code: section.code,
      label: section.label,
      modules: section.modules.map((module) => ({
        code: module.code,
        label: module.label,
        permissions: ALL_PERMISSIONS.filter((p) => p.module === module.code)
          .sort((a, b) => column(a.action) - column(b.action))
          .map(({ code, action, description, label }) => ({
            code,
            action,
            description,
            ...(label ? { label } : {}),
          })),
      })),
    }));
  }
}
