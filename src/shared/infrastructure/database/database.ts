import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/** Type of the database injected with `@InjectDrizzle()`. */
export type Database = NodePgDatabase;
