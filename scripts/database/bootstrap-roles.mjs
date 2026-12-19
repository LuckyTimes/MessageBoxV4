import { readFile } from 'node:fs/promises';
import pg from '../../apps/api/node_modules/pg/lib/index.js';
import { z } from '../../apps/api/node_modules/zod/index.js';

const config = z
  .object({
    DATABASE_BOOTSTRAP_URL: z.url(),
    MB4_RUNTIME_PASSWORD: z.string().min(12),
    MB4_MIGRATION_PASSWORD: z.string().min(12),
  })
  .parse(process.env);
const url = new URL(config.DATABASE_BOOTSTRAP_URL);
if (!/^\/mb4_synthetic_[a-z0-9_]+$/.test(url.pathname))
  throw new Error('Synthetic database required');
const client = new pg.Client({
  connectionString: url.href,
  connectionTimeoutMillis: 1000,
  statement_timeout: 5000,
});
await client.connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(672020, 1)');
  for (const [name, password] of [
    ['mb4_runtime', config.MB4_RUNTIME_PASSWORD],
    ['mb4_migrator', config.MB4_MIGRATION_PASSWORD],
  ]) {
    const existing = await client.query(
      'SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname=$1',
      [name],
    );
    if (existing.rowCount === 0) {
      const statement = await client.query(
        "SELECT format('CREATE ROLE %I LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD %L', $1::text, $2::text) AS sql",
        [name, password],
      );
      await client.query(statement.rows[0].sql);
    } else if (
      existing.rows.some(
        (role) => role.rolsuper || role.rolbypassrls || role.rolcreaterole || role.rolcreatedb,
      )
    ) {
      throw new Error('Unsafe preexisting database role');
    }
  }
  const grant = await client.query(
    "SELECT format('GRANT CONNECT, CREATE ON DATABASE %I TO mb4_migrator', current_database()) AS sql",
  );
  await client.query(grant.rows[0].sql);
  const runtimeGrant = await client.query(
    "SELECT format('GRANT CONNECT ON DATABASE %I TO mb4_runtime', current_database()) AS sql",
  );
  await client.query(runtimeGrant.rows[0].sql);
  await client.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC');
  const inventory = JSON.parse(
    await readFile(new URL('./security-inventory.json', import.meta.url), 'utf8'),
  );
  const schemas = z
    .array(z.object({ schema: z.string().regex(/^[a-z][a-z0-9_]*$/) }))
    .parse(inventory.tables);
  // Migrations 0002, 0018 and 0082 create these schemas without IF NOT EXISTS.
  const createdByMigrations = new Set(['identity', 'media', 'realtime']);
  for (const schema of new Set(schemas.map((table) => table.schema))) {
    const existing = await client.query(
      'SELECT pg_get_userbyid(nspowner) AS owner FROM pg_namespace WHERE nspname=$1',
      [schema],
    );
    if (existing.rowCount === 0) {
      if (createdByMigrations.has(schema)) continue;
      const statement = await client.query(
        "SELECT format('CREATE SCHEMA %I AUTHORIZATION mb4_migrator', $1::text) AS sql",
        [schema],
      );
      await client.query(statement.rows[0].sql);
    } else if (existing.rows[0].owner !== 'mb4_migrator')
      throw new Error('Unsafe preexisting schema owner');
  }
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
