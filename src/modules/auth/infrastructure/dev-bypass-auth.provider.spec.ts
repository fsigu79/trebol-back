import type { ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { AuthenticationRegistry } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';
import { validateEnv, type Env } from '../../../config/env.js';
import {
  DEV_BYPASS_USER,
  DevBypassAuthProvider,
} from './dev-bypass-auth.provider.js';

const BASE_ENV = {
  DATABASE_URL: 'postgres://u:p@localhost:5432/db',
  JWT_SECRET: 'x'.repeat(32),
};

function setup(enabled: boolean) {
  const registerProvider = vi.fn<AuthenticationRegistry['registerProvider']>();
  const config = { get: () => enabled } as unknown as ConfigService<Env, true>;
  const provider = new DevBypassAuthProvider(config, {
    registerProvider,
  } as unknown as AuthenticationRegistry);
  return { provider, registerProvider };
}

function httpFrom(remoteAddress: string): ExecutionContext {
  return {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => ({ socket: { remoteAddress } }) }),
  } as unknown as ExecutionContext;
}

describe('AUTH_DEV_BYPASS', () => {
  it('está apagado por defecto', () => {
    expect(validateEnv(BASE_ENV).AUTH_DEV_BYPASS).toBe(false);
  });

  it('se puede activar en desarrollo', () => {
    expect(
      validateEnv({ ...BASE_ENV, AUTH_DEV_BYPASS: 'true' }).AUTH_DEV_BYPASS,
    ).toBe(true);
  });

  it('impide arrancar en producción', () => {
    expect(() =>
      validateEnv({ ...BASE_ENV, NODE_ENV: 'production', AUTH_DEV_BYPASS: 'true' }),
    ).toThrow(/AUTH_DEV_BYPASS/);
  });
});

describe('DevBypassAuthProvider', () => {
  it('apagado, no se registra en la cadena de autenticación', () => {
    expect(setup(false).registerProvider).not.toHaveBeenCalled();
  });

  it('activo, se registra después del JWT', () => {
    const { provider, registerProvider } = setup(true);
    expect(registerProvider).toHaveBeenCalledWith(provider, { order: 100 });
  });

  it.each(['127.0.0.1', '::1', '::ffff:127.0.0.1'])(
    'una petición local (%s) entra como SUPER_ADMIN',
    (ip) => {
      expect(setup(true).provider.authenticate(httpFrom(ip))).toEqual({
        user: DEV_BYPASS_USER,
      });
    },
  );

  it('una petición de otra máquina no entra', () => {
    expect(setup(true).provider.authenticate(httpFrom('192.168.1.20'))).toBeNull();
  });
});
