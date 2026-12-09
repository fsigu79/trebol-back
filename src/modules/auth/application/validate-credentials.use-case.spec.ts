import type { PasswordHasherPort } from '../../../shared/application/ports/password-hasher.port.js';
import type { AuthUserRepository } from '../domain/auth-user.repository.js';
import { ValidateCredentialsUseCase } from './validate-credentials.use-case.js';

function setup(
  credentials: Awaited<
    ReturnType<AuthUserRepository['findCredentialsByEmail']>
  >,
  valid: boolean,
) {
  const users = {
    findActiveById: vi.fn(),
    findCredentialsByEmail: vi.fn().mockResolvedValue(credentials),
    recordLogin: vi.fn(),
    updatePasswordHash: vi.fn(),
  } satisfies AuthUserRepository;
  const hasher = {
    hash: vi.fn().mockResolvedValue('nuevo-hash'),
    verify: vi.fn().mockResolvedValue(valid),
    needsRehash: vi.fn().mockReturnValue(false),
  } satisfies PasswordHasherPort;
  return {
    useCase: new ValidateCredentialsUseCase(users, hasher),
    users,
    hasher,
  };
}

describe('ValidateCredentialsUseCase', () => {
  const active = { userId: 'u1', passwordHash: 'hash', isActive: true };

  it('devuelve el id con credenciales correctas, normaliza el email y registra el login', async () => {
    const { useCase, users } = setup(active, true);
    await expect(
      useCase.execute('  Admin@Trebol.LOCAL ', 'secreto'),
    ).resolves.toBe('u1');
    expect(users.findCredentialsByEmail).toHaveBeenCalledWith(
      'admin@trebol.local',
    );
    expect(users.recordLogin).toHaveBeenCalledWith('u1');
  });

  it('verifica un hash aunque el email no exista (mismo tiempo de respuesta)', async () => {
    const { useCase, hasher } = setup(null, false);
    await expect(useCase.execute('nadie@x.com', 'secreto')).resolves.toBeNull();
    expect(hasher.verify).toHaveBeenCalledWith('secreto', undefined);
  });

  it('rechaza contraseña incorrecta y usuario inactivo', async () => {
    await expect(
      setup(active, false).useCase.execute('a@b.com', 'mal'),
    ).resolves.toBeNull();
    await expect(
      setup({ ...active, isActive: false }, true).useCase.execute(
        'a@b.com',
        'ok',
      ),
    ).resolves.toBeNull();
  });
});
