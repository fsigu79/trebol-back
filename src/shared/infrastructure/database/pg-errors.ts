type PgLikeError = { code?: string; constraint?: string; table?: string; cause?: unknown };

/** Drizzle wraps the driver error: walks the `cause` chain looking for the PostgreSQL code. */
function findPgError(error: unknown, code: string): PgLikeError | undefined {
  for (
    let e = error as PgLikeError | undefined;
    e;
    e = e.cause as PgLikeError | undefined
  ) {
    if (e.code === code) return e;
  }
  return undefined;
}

/** 23505: UNIQUE violation. Returns the constraint name, or undefined. */
export function uniqueViolation(
  error: unknown,
): { constraint?: string } | undefined {
  const e = findPgError(error, '23505');
  return e ? { constraint: e.constraint } : undefined;
}

/**
 * 23503: foreign key violation (e.g. a role that doesn't exist). `table` is the table of the row
 * being written: more stable than the constraint name, which Drizzle shortens with a hash
 * when it exceeds 63 characters.
 */
export function foreignKeyViolation(
  error: unknown,
): { constraint?: string; table?: string } | undefined {
  const e = findPgError(error, '23503');
  return e ? { constraint: e.constraint, table: e.table } : undefined;
}
