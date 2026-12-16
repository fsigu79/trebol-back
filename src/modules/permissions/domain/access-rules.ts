import { ForbiddenError } from '../../../shared/domain/domain.error.js';
import { SUPER_ADMIN_ROLE } from './permission-catalog.js';

/** Who performs the operation: the signed-in user, with their effective roles and permissions. */
export interface Actor {
  id: string;
  roles: readonly string[];
  permissions: readonly string[];
}

/** A role with the permissions it grants. */
export interface RoleGrant {
  code: string;
  permissions: readonly string[];
}

/*
 * Rule against privilege escalation: nobody can grant (or remove, or touch someone who has)
 * more than they have themselves. Without it, someone who can only "reset passwords" could
 * change the SUPER_ADMIN's and sign in as them, and someone who can "assign permissions" would grant themselves all.
 * SUPER_ADMIN has scope over everything; the SUPER_ADMIN role is only managed by another SUPER_ADMIN.
 */

export function isSuperAdminActor(actor: Actor): boolean {
  return actor.roles.includes(SUPER_ADMIN_ROLE);
}

/** The permissions in the list the actor doesn't have. */
function missingPermissions(actor: Actor, permissions: readonly string[]): string[] {
  return [...new Set(permissions)].filter((code) => !actor.permissions.includes(code));
}

/** To create a role or change its permissions: only with permissions the actor already has. */
export function assertCanGrantPermissions(actor: Actor, permissions: readonly string[]): void {
  if (isSuperAdminActor(actor)) return;
  const missing = missingPermissions(actor, permissions);
  if (missing.length > 0) {
    throw new ForbiddenError(
      `You can't grant permissions you don't have: ${missing.join(', ')}`,
      { missingPermissions: missing },
    );
  }
}

/**
 * To assign or remove roles, or to edit, deactivate, change the password of or delete a
 * user with those roles: the actor must have all their permissions (and never if it's SUPER_ADMIN).
 */
export function assertCanManageRoles(actor: Actor, roles: readonly RoleGrant[], action: string): void {
  if (isSuperAdminActor(actor)) return;
  if (roles.some((role) => role.code === SUPER_ADMIN_ROLE)) {
    throw new ForbiddenError(
      `Only a SUPER_ADMIN can ${action} when the ${SUPER_ADMIN_ROLE} role is involved`,
    );
  }
  const missing = missingPermissions(actor, roles.flatMap((role) => role.permissions));
  if (missing.length > 0) {
    throw new ForbiddenError(
      `You can't ${action}: that role grants permissions you don't have (${missing.join(', ')})`,
      { missingPermissions: missing },
    );
  }
}
