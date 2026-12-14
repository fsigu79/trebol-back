import { ForbiddenError } from '../../../shared/domain/domain.error.js';
import { SUPER_ADMIN_ROLE } from './permission-catalog.js';

/** Quien hace la operación: el usuario con sesión, con sus roles y permisos efectivos. */
export interface Actor {
  id: string;
  roles: readonly string[];
  permissions: readonly string[];
}

/** Un rol con los permisos que otorga. */
export interface RoleGrant {
  code: string;
  permissions: readonly string[];
}

/*
 * Regla contra la escalada de privilegios: nadie puede dar (ni quitar, ni tocar a quien tiene)
 * más de lo que él mismo tiene. Sin ella, quien solo puede "restablecer contraseñas" podría
 * cambiar la del SUPER_ADMIN y entrar como él, y quien puede "asignar permisos" se daría todos.
 * SUPER_ADMIN tiene alcance sobre todo; el rol SUPER_ADMIN solo lo maneja otro SUPER_ADMIN.
 */

export function isSuperAdminActor(actor: Actor): boolean {
  return actor.roles.includes(SUPER_ADMIN_ROLE);
}

/** Los permisos de la lista que el actor no tiene. */
function missingPermissions(actor: Actor, permissions: readonly string[]): string[] {
  return [...new Set(permissions)].filter((code) => !actor.permissions.includes(code));
}

/** Para crear un rol o cambiar sus permisos: solo con permisos que el actor ya tiene. */
export function assertCanGrantPermissions(actor: Actor, permissions: readonly string[]): void {
  if (isSuperAdminActor(actor)) return;
  const missing = missingPermissions(actor, permissions);
  if (missing.length > 0) {
    throw new ForbiddenError(
      `No puedes otorgar permisos que no tienes: ${missing.join(', ')}`,
      { missingPermissions: missing },
    );
  }
}

/**
 * Para asignar o quitar roles, o para editar, desactivar, cambiar la contraseña o borrar a un
 * usuario con esos roles: el actor debe tener todos sus permisos (y nunca si es SUPER_ADMIN).
 */
export function assertCanManageRoles(actor: Actor, roles: readonly RoleGrant[], action: string): void {
  if (isSuperAdminActor(actor)) return;
  if (roles.some((role) => role.code === SUPER_ADMIN_ROLE)) {
    throw new ForbiddenError(
      `Solo un SUPER_ADMIN puede ${action} cuando interviene el rol ${SUPER_ADMIN_ROLE}`,
    );
  }
  const missing = missingPermissions(actor, roles.flatMap((role) => role.permissions));
  if (missing.length > 0) {
    throw new ForbiddenError(
      `No puedes ${action}: ese rol otorga permisos que tú no tienes (${missing.join(', ')})`,
      { missingPermissions: missing },
    );
  }
}
