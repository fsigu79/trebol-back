import { describe, expect, it } from 'vitest';
import {
  LOGIN_WINDOW_MS,
  LoginAttemptLimiter,
  MAX_FAILURES_PER_ACCOUNT,
  MAX_FAILURES_PER_ACCOUNT_AND_IP,
} from './login-attempt.limiter.js';

function setup() {
  let now = 1_000_000;
  const limiter = new LoginAttemptLimiter(() => now);
  return { limiter, advance: (ms: number) => (now += ms) };
}

describe('LoginAttemptLimiter', () => {
  it('bloquea la cuenta para una IP tras 5 fallos, sin afectar a otras IP', () => {
    const { limiter } = setup();
    for (let i = 0; i < MAX_FAILURES_PER_ACCOUNT_AND_IP - 1; i++) limiter.recordFailure('a@x.com', '1.1.1.1');
    expect(limiter.retryAfterMs('a@x.com', '1.1.1.1')).toBe(0);
    limiter.recordFailure('a@x.com', '1.1.1.1');
    expect(limiter.retryAfterMs('a@x.com', '1.1.1.1')).toBe(LOGIN_WINDOW_MS);
    expect(limiter.retryAfterMs('a@x.com', '2.2.2.2')).toBe(0);
    expect(limiter.retryAfterMs('b@x.com', '1.1.1.1')).toBe(0);
  });

  it('bloquea la cuenta desde cualquier IP tras 20 fallos repartidos (ataque distribuido)', () => {
    const { limiter } = setup();
    for (let i = 0; i < MAX_FAILURES_PER_ACCOUNT; i++) limiter.recordFailure('a@x.com', `10.0.0.${i}`);
    expect(limiter.retryAfterMs('a@x.com', '9.9.9.9')).toBeGreaterThan(0);
  });

  it('el bloqueo termina al cumplirse la ventana', () => {
    const { limiter, advance } = setup();
    for (let i = 0; i < MAX_FAILURES_PER_ACCOUNT_AND_IP; i++) limiter.recordFailure('a@x.com', '1.1.1.1');
    advance(LOGIN_WINDOW_MS - 1);
    expect(limiter.retryAfterMs('a@x.com', '1.1.1.1')).toBe(1);
    advance(1);
    expect(limiter.retryAfterMs('a@x.com', '1.1.1.1')).toBe(0);
    limiter.recordFailure('a@x.com', '1.1.1.1'); // un fallo nuevo empieza otra ventana
    expect(limiter.retryAfterMs('a@x.com', '1.1.1.1')).toBe(0);
  });

  it('un login correcto limpia los fallos de esa IP', () => {
    const { limiter } = setup();
    for (let i = 0; i < MAX_FAILURES_PER_ACCOUNT_AND_IP - 1; i++) limiter.recordFailure('a@x.com', '1.1.1.1');
    limiter.recordSuccess('a@x.com', '1.1.1.1');
    limiter.recordFailure('a@x.com', '1.1.1.1');
    expect(limiter.retryAfterMs('a@x.com', '1.1.1.1')).toBe(0);
  });
});
