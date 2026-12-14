import { Injectable } from '@nestjs/common';

/** Ventana de conteo y de bloqueo. */
export const LOGIN_WINDOW_MS = 15 * 60_000;
/** Fallos permitidos desde una misma IP contra una cuenta. */
export const MAX_FAILURES_PER_ACCOUNT_AND_IP = 5;
/**
 * Fallos permitidos contra una cuenta sumando todas las IP (ataque distribuido). Es más alto
 * que el de arriba para que un atacante no pueda bloquear al dueño de la cuenta con pocos intentos.
 */
export const MAX_FAILURES_PER_ACCOUNT = 20;

interface Counter {
  failures: number;
  /** Cuándo se reinicia el contador (y termina el bloqueo). */
  resetAt: number;
}

/**
 * Freno contra fuerza bruta por cuenta, además del límite por IP de @Throttle en /auth/login.
 * En memoria: suficiente con una instancia de la API; con varias, cada una cuenta lo suyo.
 */
@Injectable()
export class LoginAttemptLimiter {
  private readonly counters = new Map<string, Counter>();

  constructor(private readonly now: () => number = Date.now) {}

  /** Milisegundos que faltan para poder intentar de nuevo, o 0 si puede intentar ya. */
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

  /** Un login correcto limpia los fallos de esa IP (no los de otras IP contra la misma cuenta). */
  recordSuccess(email: string, ip: string): void {
    this.counters.delete(accountIpKey(email, ip));
  }

  private blockedUntil(key: string, max: number, now: number): number {
    const counter = this.counters.get(key);
    return counter && counter.resetAt > now && counter.failures >= max ? counter.resetAt : 0;
  }

  /** Quita los contadores vencidos para que el mapa no crezca sin límite. */
  private sweep(now: number): void {
    if (this.counters.size < 1_000) return;
    for (const [key, counter] of this.counters) {
      if (counter.resetAt <= now) this.counters.delete(key);
    }
  }
}

const accountKey = (email: string) => `a:${email}`;
const accountIpKey = (email: string, ip: string) => `ai:${email}|${ip}`;
