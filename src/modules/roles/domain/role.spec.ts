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
  code: 'SALES',
  name: 'Sales',
  description: null,
  isSystem: false,
  permissions: [],
  userCount: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('role rules', () => {
  it('normalizes the code to uppercase', () => {
    expect(normalizeRoleCode('  sales_manager ')).toBe('SALES_MANAGER');
  });

  it('rejects permissions not in the catalog', () => {
    expect(() => assertPermissionsExist(['users.read'])).not.toThrow();
    expect(() => assertPermissionsExist(['users.read', 'does.not-exist'])).toThrow(
      NotFoundError,
    );
  });

  it('does not allow editing SUPER_ADMIN permissions', () => {
    expect(() =>
      assertPermissionsEditable(role({ code: 'SUPER_ADMIN' })),
    ).toThrow(BusinessRuleError);
    expect(() => assertPermissionsEditable(role())).not.toThrow();
  });

  it('does not allow deleting system roles or assigned roles', () => {
    expect(() => assertDeletable(role({ isSystem: true }))).toThrow(
      BusinessRuleError,
    );
    expect(() => assertDeletable(role({ userCount: 2 }))).toThrow(
      ConflictError,
    );
    expect(() => assertDeletable(role())).not.toThrow();
  });
});
