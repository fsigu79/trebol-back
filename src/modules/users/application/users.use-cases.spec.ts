import type { SessionRevokerPort } from '../../../shared/application/ports/session-revoker.port.js';
import {
  BusinessRuleError,
  NotFoundError,
} from '../../../shared/domain/domain.error.js';
import type { User } from '../domain/user.js';
import type { UserRepository } from '../domain/user.repository.js';
import {
  AssignUserRolesUseCase,
  DeleteUserUseCase,
  UpdateUserUseCase,
} from './users.use-cases.js';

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
    ...overrides,
  };
}

describe('UpdateUserUseCase', () => {
  const sessions = (): SessionRevokerPort => ({ revokeAll: vi.fn() });

  it('no deja que un admin se desactive a sí mismo', async () => {
    const useCase = new UpdateUserUseCase(repo(), sessions());
    await expect(
      useCase.execute('u1', 'u1', { isActive: false }),
    ).rejects.toThrow(BusinessRuleError);
  });

  it('al desactivar a otro usuario cierra sus sesiones', async () => {
    const revokeAll = vi.fn();
    await new UpdateUserUseCase(repo(), { revokeAll }).execute('u1', 'u2', {
      isActive: false,
    });
    expect(revokeAll).toHaveBeenCalledWith('u2');
  });

  it('normaliza el email', async () => {
    const update = vi.fn().mockResolvedValue(user);
    await new UpdateUserUseCase(repo({ update }), sessions()).execute(
      'u1',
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
      useCase.execute('u1', 'x', { firstName: 'A' }),
    ).rejects.toThrow(NotFoundError);
  });
});

describe('protección contra autobloqueo', () => {
  it('no deja cambiar los roles propios ni borrarse', async () => {
    await expect(
      new AssignUserRolesUseCase(repo()).execute('u1', 'u1', []),
    ).rejects.toThrow(BusinessRuleError);
    await expect(
      new DeleteUserUseCase(repo()).execute('u1', 'u1'),
    ).rejects.toThrow(BusinessRuleError);
  });
});
