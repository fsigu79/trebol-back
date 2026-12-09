import { Can } from '@nestjs/authorization';
import type { PermissionCode } from '../../permissions/domain/permission-catalog.js';
import { PermissionPolicy } from './permission.policy.js';

/**
 * Exige un permiso del catálogo para entrar a la ruta: 401 sin sesión, 403 sin el permiso.
 *
 *   @RequirePermission(PERMISSIONS.USERS_CREATE)
 */
export const RequirePermission = (permission: PermissionCode) =>
  Can(PermissionPolicy, 'has', () => [permission] as const);
