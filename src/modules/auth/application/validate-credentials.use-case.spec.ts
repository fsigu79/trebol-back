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
    hash: vi.fn().mockResolvedValue('new-hash'),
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

  it('returns the id with valid credentials, normalizes the email and records the login', async () => {
    const { useCase, users } = setup(active, true);
    await expect(
      useCase.execute('  Admin@Trebol.LOCAL ', 'secret'),
    ).resolves.toBe('u1');
    expect(users.findCredentialsByEmail).toHaveBeenCalledWith(
      'admin@trebol.local',
    );
    expect(users.recordLogin).toHaveBeenCalledWith('u1');
  });

  it('verifies a hash even if the email does not exist (same response time)', async () => {
    const { useCase, hasher } = setup(null, false);
    await expect(useCase.execute('nobody@x.com', 'secret')).resolves.toBeNull();
    expect(hasher.verify).toHaveBeenCalledWith('secret', undefined);
  });

  it('rejects a wrong password and an inactive user', async () => {
    await expect(
      setup(active, false).useCase.execute('a@b.com', 'wrong'),
    ).resolves.toBeNull();
    await expect(
      setup({ ...active, isActive: false }, true).useCase.execute(
        'a@b.com',
        'ok',
      ),
    ).resolves.toBeNull();
  });
});
