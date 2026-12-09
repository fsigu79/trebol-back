import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import {
  assertDeletable,
  assertPermissionsEditable,
  assertPermissionsExist,
  normalizeRoleCode,
  type Role,
} from './role.js';

const role = (overrides: Partial<Role> = {}): Role => ({
  id: 'r1',
  code: 'VENTAS',
  name: 'Ventas',
  description: null,
  isSystem: false,
  permissions: [],
  userCount: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('reglas de roles', () => {
  it('normaliza el código a mayúsculas', () => {
    expect(normalizeRoleCode('  jefe_ventas ')).toBe('JEFE_VENTAS');
  });

  it('rechaza permisos que no están en el catálogo', () => {
    expect(() => assertPermissionsExist(['users.read'])).not.toThrow();
    expect(() => assertPermissionsExist(['users.read', 'no.existe'])).toThrow(
      NotFoundError,
    );
  });

  it('no permite editar los permisos de SUPER_ADMIN', () => {
    expect(() =>
      assertPermissionsEditable(role({ code: 'SUPER_ADMIN' })),
    ).toThrow(BusinessRuleError);
    expect(() => assertPermissionsEditable(role())).not.toThrow();
  });

  it('no permite borrar roles del sistema ni roles asignados', () => {
    expect(() => assertDeletable(role({ isSystem: true }))).toThrow(
      BusinessRuleError,
    );
    expect(() => assertDeletable(role({ userCount: 2 }))).toThrow(
      ConflictError,
    );
    expect(() => assertDeletable(role())).not.toThrow();
  });
});
