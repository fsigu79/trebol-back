import type { NewRole, Role, RoleChanges } from './role.js';

/** Puerto de persistencia de roles. Lanza ConflictError si el código ya existe. */
export interface RoleRepository {
  create(role: NewRole): Promise<Role>;
  findById(id: string): Promise<Role | null>;
  findAll(): Promise<Role[]>;
  /** null si el rol no existe. */
  update(id: string, changes: RoleChanges): Promise<Role | null>;
  /** Reemplaza todos los permisos del rol. */
  setPermissions(id: string, permissionCodes: string[]): Promise<void>;
  delete(id: string): Promise<boolean>;
}

export const ROLE_REPOSITORY = Symbol('ROLE_REPOSITORY');
