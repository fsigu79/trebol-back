import { BusinessRuleError } from '../../../shared/domain/domain.error.js';

export interface UserRoleRef {
  id: string;
  code: string;
  name: string;
}

/** User as the application sees it: never carries the password hash. */
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  roles: UserRoleRef[];
}

export interface NewUser {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  avatarUrl?: string | null;
  isActive: boolean;
  roleIds: string[];
}

export interface UserChanges {
  email?: string;
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  isActive?: boolean;
}

export interface UserFilter {
  isActive?: boolean;
  roleId?: string;
}

// ---- Domain rules ----

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Prevents an administrator from locking themselves out (deactivating, deleting, removing their roles). */
export function assertNotSelf(
  actorId: string,
  targetId: string,
  action: string,
): void {
  if (actorId === targetId) {
    throw new BusinessRuleError(`You can't ${action} your own user`);
  }
}
