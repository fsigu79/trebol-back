import { BusinessRuleError } from '../../../shared/domain/domain.error.js';

export interface UserRoleRef {
  id: string;
  code: string;
  name: string;
}

/** Usuario tal como lo ve la aplicación: nunca lleva el hash de la contraseña. */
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

// ---- Reglas del dominio ----

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Evita que un administrador se bloquee a sí mismo (desactivarse, borrarse, quitarse roles). */
export function assertNotSelf(
  actorId: string,
  targetId: string,
  action: string,
): void {
  if (actorId === targetId) {
    throw new BusinessRuleError(`No puedes ${action} tu propio usuario`);
  }
}
