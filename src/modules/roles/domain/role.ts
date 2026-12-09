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

// ---- Reglas del dominio ----

export function normalizeRoleCode(code: string): string {
  return code.trim().toUpperCase();
}

export function assertPermissionsExist(codes: string[]): void {
  const unknown = codes.filter((c) => !ALL_PERMISSION_CODES.includes(c));
  if (unknown.length > 0) {
    throw new NotFoundError(`Permisos inexistentes: ${unknown.join(', ')}`);
  }
}

/** SUPER_ADMIN tiene acceso total por definición: sus permisos no se editan. */
export function assertPermissionsEditable(role: Role): void {
  if (role.code === SUPER_ADMIN_ROLE) {
    throw new BusinessRuleError(
      'Los permisos del rol SUPER_ADMIN no se pueden modificar',
    );
  }
}

export function assertDeletable(role: Role): void {
  if (role.isSystem) {
    throw new BusinessRuleError(
      `El rol ${role.code} es del sistema y no se puede eliminar`,
    );
  }
  if (role.userCount > 0) {
    throw new ConflictError(
      `El rol ${role.code} está asignado a ${role.userCount} usuario(s); quítalo de ellos antes de eliminarlo`,
    );
  }
}
