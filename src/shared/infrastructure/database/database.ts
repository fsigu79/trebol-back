import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/** Tipo de la base de datos inyectada con `@InjectDrizzle()`. */
export type Database = NodePgDatabase;
