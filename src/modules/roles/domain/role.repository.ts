import type { NewRole, Role, RoleChanges } from './role.js';

/** Role persistence port. Throws ConflictError if the code already exists. */
export interface RoleRepository {
  create(role: NewRole): Promise<Role>;
  findById(id: string): Promise<Role | null>;
  findAll(): Promise<Role[]>;
  /** null if the role doesn't exist. */
  update(id: string, changes: RoleChanges): Promise<Role | null>;
  /** Replaces all of the role's permissions. */
  setPermissions(id: string, permissionCodes: string[]): Promise<void>;
  delete(id: string): Promise<boolean>;
}

export const ROLE_REPOSITORY = Symbol('ROLE_REPOSITORY');
