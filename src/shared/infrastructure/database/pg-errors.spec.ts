import { describe, expect, it } from 'vitest';
import { foreignKeyViolation, uniqueViolation } from './pg-errors.js';

/** This is how the Postgres error arrives: wrapped by Drizzle in `cause`. */
const wrapped = (pg: object) => Object.assign(new Error('Failed query'), { cause: pg });

describe('pg-errors', () => {
  it('foreignKeyViolation returns the constraint and the table of the row being written', () => {
    const error = wrapped({ code: '23503', constraint: 'x_fkey', table: 'product_colors' });
    expect(foreignKeyViolation(error)).toEqual({ constraint: 'x_fkey', table: 'product_colors' });
    expect(uniqueViolation(error)).toBeUndefined();
  });

  it('uniqueViolation recognizes code 23505', () => {
    expect(uniqueViolation(wrapped({ code: '23505', constraint: 'pro_slug_idx' }))).toEqual({
      constraint: 'pro_slug_idx',
    });
    expect(foreignKeyViolation(new Error('other'))).toBeUndefined();
  });
});
