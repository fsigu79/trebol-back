import { Injectable } from '@nestjs/common';

/** Counting and lockout window. */
export const LOGIN_WINDOW_MS = 15 * 60_000;
/** Failures allowed from a single IP against an account. */
export const MAX_FAILURES_PER_ACCOUNT_AND_IP = 5;
/**
 * Failures allowed against an account across all IPs (distributed attack). Higher than the
 * one above so an attacker can't lock out the account owner with a few attempts.
 */
export const MAX_FAILURES_PER_ACCOUNT = 20;

interface Counter {
  failures: number;
  /** When the counter resets (and the lock ends). */
  resetAt: number;
}

/**
 * Per-account brute-force brake, on top of the per-IP @Throttle limit on /auth/login.
 * In memory: enough with one API instance; with several, each one counts its own.
 */
@Injectable()
export class LoginAttemptLimiter {
  private readonly counters = new Map<string, Counter>();

  constructor(private readonly now: () => number = Date.now) {}

  /** Milliseconds left until another attempt is allowed, or 0 if it can try now. */
  retryAfterMs(email: string, ip: string): number {
    const now = this.now();
    const blockedUntil = [
      this.blockedUntil(accountIpKey(email, ip), MAX_FAILURES_PER_ACCOUNT_AND_IP, now),
      this.blockedUntil(accountKey(email), MAX_FAILURES_PER_ACCOUNT, now),
    ];
    return Math.max(0, ...blockedUntil.map((until) => until - now));
  }

  recordFailure(email: string, ip: string): void {
    const now = this.now();
    this.sweep(now);
    for (const key of [accountIpKey(email, ip), accountKey(email)]) {
      const current = this.counters.get(key);
      if (current && current.resetAt > now) current.failures++;
      else this.counters.set(key, { failures: 1, resetAt: now + LOGIN_WINDOW_MS });
    }
  }

  /** A successful login clears that IP's failures (not other IPs' against the same account). */
  recordSuccess(email: string, ip: string): void {
    this.counters.delete(accountIpKey(email, ip));
  }

  private blockedUntil(key: string, max: number, now: number): number {
    const counter = this.counters.get(key);
    return counter && counter.resetAt > now && counter.failures >= max ? counter.resetAt : 0;
  }

  /** Removes expired counters so the map doesn't grow unbounded. */
  private sweep(now: number): void {
    if (this.counters.size < 1_000) return;
    for (const [key, counter] of this.counters) {
      if (counter.resetAt <= now) this.counters.delete(key);
    }
  }
}

const accountKey = (email: string) => `a:${email}`;
const accountIpKey = (email: string, ip: string) => `ai:${email}|${ip}`;
