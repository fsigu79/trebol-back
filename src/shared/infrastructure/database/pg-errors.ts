type PgLikeError = { code?: string; constraint?: string; table?: string; cause?: unknown };

/** Drizzle envuelve el error del driver: recorre la cadena de `cause` buscando el código de PostgreSQL. */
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

/** 23505: violación de UNIQUE. Devuelve el nombre de la restricción, o undefined. */
export function uniqueViolation(
  error: unknown,
): { constraint?: string } | undefined {
  const e = findPgError(error, '23505');
  return e ? { constraint: e.constraint } : undefined;
}

/**
 * 23503: violación de clave foránea (p. ej. un rol que no existe). `table` es la tabla de la fila
 * que se escribía: más estable que el nombre de la restricción, que Drizzle acorta con un hash
 * cuando pasa de 63 caracteres.
 */
export function foreignKeyViolation(
  error: unknown,
): { constraint?: string; table?: string } | undefined {
  const e = findPgError(error, '23503');
  return e ? { constraint: e.constraint, table: e.table } : undefined;
}
