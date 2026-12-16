import type { Page, PageQuery } from '../../../shared/domain/pagination.js';
import type { RoleGrant } from '../../permissions/domain/access-rules.js';
import type { NewUser, User, UserChanges, UserFilter } from './user.js';

/**
 * User persistence port.
 * - Duplicate email: throws ConflictError.
 * - Nonexistent role in roleIds: throws NotFoundError.
 */
export interface UserRepository {
  create(user: NewUser): Promise<User>;
  findById(id: string): Promise<User | null>;
  list(query: PageQuery & UserFilter): Promise<Page<User>>;
  /** null if the user doesn't exist. */
  update(id: string, changes: UserChanges): Promise<User | null>;
  /** Replaces the user's roles. */
  setRoles(id: string, roleIds: string[]): Promise<void>;
  findPasswordHash(id: string): Promise<string | null>;
  updatePasswordHash(id: string, passwordHash: string): Promise<boolean>;
  delete(id: string): Promise<boolean>;
  /** The roles with their permissions (ids that don't exist are skipped). */
  findRoleGrants(roleIds: readonly string[]): Promise<RoleGrant[]>;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
