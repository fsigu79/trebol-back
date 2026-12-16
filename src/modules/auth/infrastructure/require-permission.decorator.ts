import { Can } from '@nestjs/authorization';
import type { PermissionCode } from '../../permissions/domain/permission-catalog.js';
import { PermissionPolicy } from './permission.policy.js';

/**
 * Requires a catalog permission to access the route: 401 without a session, 403 without the permission.
 *
 *   @RequirePermission(PERMISSIONS.USERS_CREATE)
 */
export const RequirePermission = (permission: PermissionCode) =>
  Can(PermissionPolicy, 'has', () => [permission] as const);
