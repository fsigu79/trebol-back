import type { Page, PageQuery } from '../../../shared/domain/pagination.js';
import type { RoleGrant } from '../../permissions/domain/access-rules.js';
import type { NewUser, User, UserChanges, UserFilter } from './user.js';

/**
 * Puerto de persistencia de usuarios.
 * - Email repetido: lanza ConflictError.
 * - Rol inexistente en roleIds: lanza NotFoundError.
 */
export interface UserRepository {
  create(user: NewUser): Promise<User>;
  findById(id: string): Promise<User | null>;
  list(query: PageQuery & UserFilter): Promise<Page<User>>;
  /** null si el usuario no existe. */
  update(id: string, changes: UserChanges): Promise<User | null>;
  /** Reemplaza los roles del usuario. */
  setRoles(id: string, roleIds: string[]): Promise<void>;
  findPasswordHash(id: string): Promise<string | null>;
  updatePasswordHash(id: string, passwordHash: string): Promise<boolean>;
  delete(id: string): Promise<boolean>;
  /** Los roles con sus permisos (los ids que no existen se omiten). */
  findRoleGrants(roleIds: readonly string[]): Promise<RoleGrant[]>;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
