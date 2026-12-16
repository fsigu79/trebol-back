import { describe, expect, it } from 'vitest';
import { ForbiddenError } from '../../../shared/domain/domain.error.js';
import { assertCanGrantPermissions, assertCanManageRoles, type Actor } from './access-rules.js';

const SUPER: Actor = { id: 's', roles: ['SUPER_ADMIN'], permissions: [] };
const EDITOR: Actor = { id: 'e', roles: ['EDITOR'], permissions: ['roles.read', 'roles.assign-permissions', 'products.read'] };

describe('access-rules', () => {
  it('only permissions you have can be granted', () => {
    expect(() => assertCanGrantPermissions(EDITOR, ['products.read'])).not.toThrow();
    expect(() => assertCanGrantPermissions(EDITOR, ['products.read', 'users.delete'])).toThrow(
      ForbiddenError,
    );
    expect(() => assertCanGrantPermissions(SUPER, ['users.delete'])).not.toThrow();
  });

  it('the error lists the missing permissions', () => {
    try {
      assertCanGrantPermissions(EDITOR, ['users.delete', 'users.delete', 'roles.read']);
      expect.unreachable();
    } catch (error) {
      expect((error as ForbiddenError).details).toEqual({ missingPermissions: ['users.delete'] });
    }
  });

  it('only a SUPER_ADMIN manages the SUPER_ADMIN role, even with no stored permissions', () => {
    const sa = { code: 'SUPER_ADMIN', permissions: [] };
    expect(() => assertCanManageRoles(EDITOR, [sa], 'assign')).toThrow(/Only a SUPER_ADMIN/);
    expect(() => assertCanManageRoles(SUPER, [sa], 'assign')).not.toThrow();
  });

  it('a role can be managed if you have all its permissions', () => {
    expect(() =>
      assertCanManageRoles(EDITOR, [{ code: 'READER', permissions: ['products.read'] }], 'assign'),
    ).not.toThrow();
    expect(() =>
      assertCanManageRoles(EDITOR, [{ code: 'X', permissions: ['products.delete'] }], 'assign'),
    ).toThrow(ForbiddenError);
    expect(() => assertCanManageRoles(EDITOR, [], 'assign')).not.toThrow();
  });
});
