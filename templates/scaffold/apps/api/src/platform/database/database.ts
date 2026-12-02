import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/** Drizzle client type used by repository adapters. */
export type Database = NodePgDatabase;

/**
 * DI token for the Drizzle client. Inject with:
 * `constructor(@Inject(DATABASE) private readonly db: Database) {}`
 * and import as `import { DATABASE, type Database } from '#platform/database/database';`
 * (`Database` is a type alias, so it must be a type-only import — TS1272).
 */
export const DATABASE = Symbol('DATABASE');

export const PG_POOL = Symbol('PG_POOL');
