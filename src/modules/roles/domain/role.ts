import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import {
  ALL_PERMISSION_CODES,
  SUPER_ADMIN_ROLE,
} from '../../permissions/domain/permission-catalog.js';

export interface Role {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  userCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewRole {
  code: string;
  name: string;
  description?: string | null;
  permissions: string[];
}

export interface RoleChanges {
  name?: string;
  description?: string | null;
}

// ---- Domain rules ----

export function normalizeRoleCode(code: string): string {
  return code.trim().toUpperCase();
}

export function assertPermissionsExist(codes: string[]): void {
  const unknown = codes.filter((c) => !ALL_PERMISSION_CODES.includes(c));
  if (unknown.length > 0) {
    throw new NotFoundError(`Unknown permissions: ${unknown.join(', ')}`);
  }
}

/** SUPER_ADMIN has full access by definition: its permissions aren't edited. */
export function assertPermissionsEditable(role: Role): void {
  if (role.code === SUPER_ADMIN_ROLE) {
    throw new BusinessRuleError(
      'The SUPER_ADMIN role permissions cannot be changed',
    );
  }
}

export function assertDeletable(role: Role): void {
  if (role.isSystem) {
    throw new BusinessRuleError(
      `The ${role.code} role is a system role and cannot be deleted`,
    );
  }
  if (role.userCount > 0) {
    throw new ConflictError(
      `The ${role.code} role is assigned to ${role.userCount} user(s); remove it from them before deleting it`,
    );
  }
}
