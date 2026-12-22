import { Can } from '@nestjs/authorization';
import type { PermissionCode } from '../../permissions/domain/permission-catalog.js';
import { PermissionPolicy } from './permission.policy.js';

/**
 * Requires a catalog permission to access the route: 401 without a session, 403 without it.
 * With several, any one of them is enough.
 *
 *   @RequirePermission(PERMISSIONS.USERS_CREATE)
 *   @RequirePermission(PERMISSIONS.COLORS_READ, PERMISSIONS.PRODUCTS_READ)
 */
export const RequirePermission = (
  permission: PermissionCode,
  ...alternatives: PermissionCode[]
) => Can(PermissionPolicy, 'hasAny', () => [[permission, ...alternatives]] as const);
