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

  it('no deja que un admin se desactive a sí mismo', async () => {
    const useCase = new UpdateUserUseCase(repo(), sessions());
    await expect(
      useCase.execute(ADMIN, 'u1', { isActive: false }),
    ).rejects.toThrow(BusinessRuleError);
  });

  it('al desactivar a otro usuario cierra sus sesiones', async () => {
    const revokeAll = vi.fn();
    await new UpdateUserUseCase(repo(), { revokeAll }).execute(ADMIN, 'u2', {
      isActive: false,
    });
    expect(revokeAll).toHaveBeenCalledWith('u2');
  });

  it('normaliza el email', async () => {
    const update = vi.fn().mockResolvedValue(user);
    await new UpdateUserUseCase(repo({ update }), sessions()).execute(
      ADMIN,
      'u2',
      {
        email: ' Nuevo@Mail.COM ',
      },
    );
    expect(update).toHaveBeenCalledWith('u2', {
      email: 'nuevo@mail.com',
    });
  });

  it('404 si el usuario no existe', async () => {
    const useCase = new UpdateUserUseCase(
      repo({ update: vi.fn().mockResolvedValue(null) }),
      sessions(),
    );
    await expect(
      useCase.execute(ADMIN, 'x', { firstName: 'A' }),
    ).rejects.toThrow(NotFoundError);
  });
});

describe('protección contra autobloqueo', () => {
  it('no deja cambiar los roles propios ni borrarse', async () => {
    await expect(
      new AssignUserRolesUseCase(repo()).execute(ADMIN, 'u1', []),
    ).rejects.toThrow(BusinessRuleError);
    await expect(
      new DeleteUserUseCase(repo()).execute(ADMIN, 'u1'),
    ).rejects.toThrow(BusinessRuleError);
  });
});

describe('escalada de privilegios', () => {
  // Recursos humanos: gestiona usuarios, pero no tiene permisos de catálogo.
  const HR: Actor = {
    id: 'hr',
    roles: ['RRHH'],
    permissions: ['users.read', 'users.create', 'users.update', 'users.reset-password', 'users.assign-roles'],
  };
  const GRANTS: Record<string, RoleGrant> = {
    'r-sa': { code: 'SUPER_ADMIN', permissions: [] },
    'r-catalog': { code: 'CATALOGO', permissions: ['products.read', 'products.delete'] },
    'r-reader': { code: 'LECTOR', permissions: ['users.read'] },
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

  it('sin ser SUPER_ADMIN no se cambia la contraseña de un SUPER_ADMIN (ni se cierran sus sesiones)', async () => {
    const updatePasswordHash = vi.fn();
    const revokeAll = vi.fn();
    await expect(
      new ResetUserPasswordUseCase(grantsRepo(['r-sa'], { updatePasswordHash }), hasher, { revokeAll })
        .execute(HR, 'u2', 'nueva-clave-segura'),
    ).rejects.toThrow(ForbiddenError);
    expect(updatePasswordHash).not.toHaveBeenCalled();
    expect(revokeAll).not.toHaveBeenCalled();
  });

  it('tampoco se desactiva ni se borra a un SUPER_ADMIN', async () => {
    const r = grantsRepo(['r-sa']);
    await expect(
      new UpdateUserUseCase(r, { revokeAll: vi.fn() }).execute(HR, 'u2', { isActive: false }),
    ).rejects.toThrow(ForbiddenError);
    await expect(new DeleteUserUseCase(r).execute(HR, 'u2')).rejects.toThrow(ForbiddenError);
    expect(r.update).not.toHaveBeenCalled();
    expect(r.delete).not.toHaveBeenCalled();
  });

  it('no se asigna el rol SUPER_ADMIN ni un rol con permisos que uno no tiene', async () => {
    const setRoles = vi.fn();
    const r = grantsRepo(['r-reader'], { setRoles });
    await expect(new AssignUserRolesUseCase(r).execute(HR, 'u2', ['r-sa'])).rejects.toThrow(
      /Solo un SUPER_ADMIN/,
    );
    await expect(new AssignUserRolesUseCase(r).execute(HR, 'u2', ['r-catalog'])).rejects.toThrow(
      /products\.read, products\.delete/,
    );
    await expect(
      new CreateUserUseCase(r, hasher).execute(HR, {
        email: 'x@y.com', password: 'clave-segura', firstName: 'X', lastName: 'Y', roleIds: ['r-catalog'],
      }),
    ).rejects.toThrow(ForbiddenError);
    expect(setRoles).not.toHaveBeenCalled();
    expect(r.create).not.toHaveBeenCalled();
  });

  it('dentro de su alcance sí puede', async () => {
    const setRoles = vi.fn();
    await new AssignUserRolesUseCase(grantsRepo(['r-reader'], { setRoles })).execute(HR, 'u2', ['r-reader']);
    expect(setRoles).toHaveBeenCalledWith('u2', ['r-reader']);
  });

  it('un SUPER_ADMIN puede todo', async () => {
    const updatePasswordHash = vi.fn().mockResolvedValue(true);
    await new ResetUserPasswordUseCase(grantsRepo(['r-sa'], { updatePasswordHash }), hasher, {
      revokeAll: vi.fn(),
    }).execute(ADMIN, 'u2', 'nueva-clave-segura');
    expect(updatePasswordHash).toHaveBeenCalled();
  });
});
