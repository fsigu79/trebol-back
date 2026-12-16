import type { SessionRevokerPort } from '../../../shared/application/ports/session-revoker.port.js';
import {
  BusinessRuleError,
  ForbiddenError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import type { Actor, RoleGrant } from '../../permissions/domain/access-rules.js';
import type { User } from '../domain/user.js';
import type { UserRepository } from '../domain/user.repository.js';
import {
  AssignUserRolesUseCase,
  CreateUserUseCase,
  DeleteUserUseCase,
  ResetUserPasswordUseCase,
  UpdateUserUseCase,
} from './users.use-cases.js';

const ADMIN: Actor = { id: 'u1', roles: ['SUPER_ADMIN'], permissions: [] };

const user = {
  id: 'u2',
  email: 'a@b.com',
  isActive: true,
  roles: [],
} as unknown as User;

function repo(overrides: Partial<UserRepository> = {}): UserRepository {
  return {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(user),
    list: vi.fn(),
    update: vi.fn().mockResolvedValue(user),
    setRoles: vi.fn(),
    findPasswordHash: vi.fn(),
    updatePasswordHash: vi.fn(),
    delete: vi.fn().mockResolvedValue(true),
    findRoleGrants: vi.fn().mockResolvedValue([]),
    ...overrides,
  };
}

describe('UpdateUserUseCase', () => {
  const sessions = (): SessionRevokerPort => ({ revokeAll: vi.fn() });

  it('does not let an admin deactivate themselves', async () => {
    const useCase = new UpdateUserUseCase(repo(), sessions());
    await expect(
      useCase.execute(ADMIN, 'u1', { isActive: false }),
    ).rejects.toThrow(BusinessRuleError);
  });

  it('deactivating another user ends their sessions', async () => {
    const revokeAll = vi.fn();
    await new UpdateUserUseCase(repo(), { revokeAll }).execute(ADMIN, 'u2', {
      isActive: false,
    });
    expect(revokeAll).toHaveBeenCalledWith('u2');
  });

  it('normalizes the email', async () => {
    const update = vi.fn().mockResolvedValue(user);
    await new UpdateUserUseCase(repo({ update }), sessions()).execute(
      ADMIN,
      'u2',
      {
        email: ' New@Mail.COM ',
      },
    );
    expect(update).toHaveBeenCalledWith('u2', {
      email: 'new@mail.com',
    });
  });

  it('404 if the user does not exist', async () => {
    const useCase = new UpdateUserUseCase(
      repo({ update: vi.fn().mockResolvedValue(null) }),
      sessions(),
    );
    await expect(
      useCase.execute(ADMIN, 'x', { firstName: 'A' }),
    ).rejects.toThrow(NotFoundError);
  });
});

describe('self-lockout protection', () => {
  it('does not allow changing your own roles or deleting yourself', async () => {
    await expect(
      new AssignUserRolesUseCase(repo()).execute(ADMIN, 'u1', []),
    ).rejects.toThrow(BusinessRuleError);
    await expect(
      new DeleteUserUseCase(repo()).execute(ADMIN, 'u1'),
    ).rejects.toThrow(BusinessRuleError);
  });
});

describe('privilege escalation', () => {
  // Human resources: manages users, but has no catalog permissions.
  const HR: Actor = {
    id: 'hr',
    roles: ['HR'],
    permissions: ['users.read', 'users.create', 'users.update', 'users.reset-password', 'users.assign-roles'],
  };
  const GRANTS: Record<string, RoleGrant> = {
    'r-sa': { code: 'SUPER_ADMIN', permissions: [] },
    'r-catalog': { code: 'CATALOG', permissions: ['products.read', 'products.delete'] },
    'r-reader': { code: 'READER', permissions: ['users.read'] },
  };
  const target = (roleIds: string[]) =>
    ({ ...user, roles: roleIds.map((id) => ({ id, code: GRANTS[id].code, name: id })) }) as User;
  const grantsRepo = (targetRoles: string[], overrides: Partial<UserRepository> = {}) =>
    repo({
      findById: vi.fn().mockResolvedValue(target(targetRoles)),
      findRoleGrants: vi.fn(async (ids: readonly string[]) => ids.map((id) => GRANTS[id])),
      ...overrides,
    });
  const hasher = { hash: vi.fn(async () => 'hash'), verify: vi.fn(), needsRehash: vi.fn() };

  it('a non-SUPER_ADMIN cannot change a SUPER_ADMIN password (nor end their sessions)', async () => {
    const updatePasswordHash = vi.fn();
    const revokeAll = vi.fn();
    await expect(
      new ResetUserPasswordUseCase(grantsRepo(['r-sa'], { updatePasswordHash }), hasher, { revokeAll })
        .execute(HR, 'u2', 'new-secure-password'),
    ).rejects.toThrow(ForbiddenError);
    expect(updatePasswordHash).not.toHaveBeenCalled();
    expect(revokeAll).not.toHaveBeenCalled();
  });

  it('nor deactivate or delete a SUPER_ADMIN', async () => {
    const r = grantsRepo(['r-sa']);
    await expect(
      new UpdateUserUseCase(r, { revokeAll: vi.fn() }).execute(HR, 'u2', { isActive: false }),
    ).rejects.toThrow(ForbiddenError);
    await expect(new DeleteUserUseCase(r).execute(HR, 'u2')).rejects.toThrow(ForbiddenError);
    expect(r.update).not.toHaveBeenCalled();
    expect(r.delete).not.toHaveBeenCalled();
  });

  it('cannot assign the SUPER_ADMIN role or a role with permissions you lack', async () => {
    const setRoles = vi.fn();
    const r = grantsRepo(['r-reader'], { setRoles });
    await expect(new AssignUserRolesUseCase(r).execute(HR, 'u2', ['r-sa'])).rejects.toThrow(
      /Only a SUPER_ADMIN/,
    );
    await expect(new AssignUserRolesUseCase(r).execute(HR, 'u2', ['r-catalog'])).rejects.toThrow(
      /products\.read, products\.delete/,
    );
    await expect(
      new CreateUserUseCase(r, hasher).execute(HR, {
        email: 'x@y.com', password: 'secure-password', firstName: 'X', lastName: 'Y', roleIds: ['r-catalog'],
      }),
    ).rejects.toThrow(ForbiddenError);
    expect(setRoles).not.toHaveBeenCalled();
    expect(r.create).not.toHaveBeenCalled();
  });

  it('within their scope it can', async () => {
    const setRoles = vi.fn();
    await new AssignUserRolesUseCase(grantsRepo(['r-reader'], { setRoles })).execute(HR, 'u2', ['r-reader']);
    expect(setRoles).toHaveBeenCalledWith('u2', ['r-reader']);
  });

  it('a SUPER_ADMIN can do everything', async () => {
    const updatePasswordHash = vi.fn().mockResolvedValue(true);
    await new ResetUserPasswordUseCase(grantsRepo(['r-sa'], { updatePasswordHash }), hasher, {
      revokeAll: vi.fn(),
    }).execute(ADMIN, 'u2', 'new-secure-password');
    expect(updatePasswordHash).toHaveBeenCalled();
  });
});
