import { describe, expect, it } from 'vitest';
import { ForbiddenError } from '../../../shared/domain/domain.error.js';
import { assertCanGrantPermissions, assertCanManageRoles, type Actor } from './access-rules.js';

const SUPER: Actor = { id: 's', roles: ['SUPER_ADMIN'], permissions: [] };
const EDITOR: Actor = { id: 'e', roles: ['EDITOR'], permissions: ['roles.read', 'roles.assign-permissions', 'products.read'] };

describe('access-rules', () => {
  it('solo se otorgan permisos que uno tiene', () => {
    expect(() => assertCanGrantPermissions(EDITOR, ['products.read'])).not.toThrow();
    expect(() => assertCanGrantPermissions(EDITOR, ['products.read', 'users.delete'])).toThrow(
      ForbiddenError,
    );
    expect(() => assertCanGrantPermissions(SUPER, ['users.delete'])).not.toThrow();
  });

  it('el error lista los permisos que faltan', () => {
    try {
      assertCanGrantPermissions(EDITOR, ['users.delete', 'users.delete', 'roles.read']);
      expect.unreachable();
    } catch (error) {
      expect((error as ForbiddenError).details).toEqual({ missingPermissions: ['users.delete'] });
    }
  });

  it('el rol SUPER_ADMIN solo lo maneja un SUPER_ADMIN, aunque no tenga permisos guardados', () => {
    const sa = { code: 'SUPER_ADMIN', permissions: [] };
    expect(() => assertCanManageRoles(EDITOR, [sa], 'asignar')).toThrow(/Solo un SUPER_ADMIN/);
    expect(() => assertCanManageRoles(SUPER, [sa], 'asignar')).not.toThrow();
  });

  it('un rol se maneja si uno tiene todos sus permisos', () => {
    expect(() =>
      assertCanManageRoles(EDITOR, [{ code: 'LECTOR', permissions: ['products.read'] }], 'asignar'),
    ).not.toThrow();
    expect(() =>
      assertCanManageRoles(EDITOR, [{ code: 'X', permissions: ['products.delete'] }], 'asignar'),
    ).toThrow(ForbiddenError);
    expect(() => assertCanManageRoles(EDITOR, [], 'asignar')).not.toThrow();
  });
});
