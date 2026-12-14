import { describe, expect, it } from 'vitest';
import { foreignKeyViolation, uniqueViolation } from './pg-errors.js';

/** Así llega el error de Postgres: envuelto por Drizzle en `cause`. */
const wrapped = (pg: object) => Object.assign(new Error('Failed query'), { cause: pg });

describe('pg-errors', () => {
  it('foreignKeyViolation devuelve la restricción y la tabla de la fila que se escribía', () => {
    const error = wrapped({ code: '23503', constraint: 'x_fkey', table: 'product_colors' });
    expect(foreignKeyViolation(error)).toEqual({ constraint: 'x_fkey', table: 'product_colors' });
    expect(uniqueViolation(error)).toBeUndefined();
  });

  it('uniqueViolation reconoce el código 23505', () => {
    expect(uniqueViolation(wrapped({ code: '23505', constraint: 'pro_slug_idx' }))).toEqual({
      constraint: 'pro_slug_idx',
    });
    expect(foreignKeyViolation(new Error('otro'))).toBeUndefined();
  });
});
