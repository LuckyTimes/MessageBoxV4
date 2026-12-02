import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import pg from '../../apps/api/node_modules/pg/lib/index.js';
import { drizzle } from '../../apps/api/node_modules/drizzle-orm/node-postgres/index.js';
import { migrate } from '../../apps/api/node_modules/drizzle-orm/node-postgres/migrator.js';
import { z } from '../../apps/api/node_modules/zod/index.js';

const root = resolve(import.meta.dirname, '../..');
const evidence = resolve(root, '.cache/messagebox-v4/MB4-020');
const sha = (value) => createHash('sha256').update(value).digest('hex');
const config = z.object({ DATABASE_MIGRATION_URL: z.url() }).parse(process.env);
const url = new URL(config.DATABASE_MIGRATION_URL);
if (
  !/^\/mb4_synthetic_[a-z0-9_]+$/.test(url.pathname) ||
  decodeURIComponent(url.username) !== 'mb4_migrator'
)
  throw new Error('Synthetic migration role required');
const inventory = JSON.parse(
  await readFile(resolve(root, 'scripts/database/security-inventory.json'), 'utf8'),
);
const suffix = inventory.batch === '022_023_028' ? '' : '-' + inventory.batch;
const receiptText = await readFile(resolve(evidence, 'generated-batch' + suffix + '.json'), 'utf8');
const receipt = JSON.parse(receiptText);
if (sha(JSON.stringify(inventory)) !== receipt.inventorySha256)
  throw new Error('Security inventory differs from generated batch');
for (const file of [...receipt.files, ...inventory.sources]) {
  if (sha(await readFile(resolve(root, file.path))) !== file.sha256)
    throw new Error('Pinned input changed: ' + file.path);
}
const client = new pg.Client({
  connectionString: url.href,
  connectionTimeoutMillis: 1000,
  statement_timeout: 30000,
});
await client.connect();
try {
  const role = await client.query(
    "SELECT current_user = 'mb4_migrator' AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole AS safe FROM pg_roles WHERE rolname=current_user",
  );
  if (role.rows[0]?.safe !== true) throw new Error('Unsafe migration role');
  if (inventory.emailCollation) {
    const collation = await client.query(
      "SELECT c.collprovider = 'i' AND c.collisdeterministic AND c.collversion=$3 AND pg_collation_actual_version(c.oid)=$3 AS valid FROM pg_collation c JOIN pg_namespace n ON n.oid=c.collnamespace WHERE n.nspname=$1 AND c.collname=$2",
      [
        inventory.emailCollation.schema,
        inventory.emailCollation.name,
        inventory.emailCollation.version,
      ],
    );
    if (collation.rows.length !== 1 || collation.rows[0].valid !== true)
      throw new Error('Pinned email collation mismatch');
  }
  await migrate(drizzle(client), { migrationsFolder: resolve(root, 'apps/api/drizzle') });
  const tables = [];
  for (const table of inventory.tables) {
    const result = await client.query(
      "SELECT c.relrowsecurity AS enabled,c.relforcerowsecurity AS forced,pg_get_userbyid(c.relowner) AS owner,has_table_privilege('mb4_runtime',c.oid,'SELECT') AS select,has_table_privilege('mb4_runtime',c.oid,'INSERT') AS insert,has_table_privilege('mb4_runtime',c.oid,'UPDATE') AS update,has_table_privilege('mb4_runtime',c.oid,'DELETE') AS delete,has_table_privilege('mb4_runtime',c.oid,'TRUNCATE') AS truncate,has_table_privilege('mb4_runtime',c.oid,'TRIGGER') AS trigger,has_table_privilege('mb4_runtime',c.oid,'REFERENCES') AS references FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid WHERE n.nspname=$1 AND c.relname=$2",
      [table.schema, table.name],
    );
    const actual = result.rows[0];
    if (
      !actual?.enabled ||
      !actual.forced ||
      actual.owner !== 'mb4_migrator' ||
      actual.truncate ||
      actual.trigger ||
      actual.references
    )
      throw new Error('Unsafe generated table ' + table.schema + '.' + table.name);
    for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      if (actual[privilege.toLowerCase()] !== table.privileges.includes(privilege))
        throw new Error('Unexpected runtime privilege ' + table.name + '/' + privilege);
    }
    for (const [kind, key] of [
      ['UPDATE', 'updateColumns'],
      ['SELECT', 'selectColumns'],
    ]) {
      if (!table[key]) continue;
      const columns = await client.query(
        "SELECT a.attname,has_column_privilege('mb4_runtime',c.oid,a.attname,$3) AS allowed FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON c.relnamespace=n.oid WHERE n.nspname=$1 AND c.relname=$2 AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum",
        [table.schema, table.name, kind],
      );
      if (columns.rows.some((column) => column.allowed !== table[key].includes(column.attname)))
        throw new Error('Unexpected column privilege');
      actual[key] = columns.rows;
    }
    tables.push({ schema: table.schema, name: table.name, ...actual });
  }
  const migrations = await client.query(
    'SELECT id,hash,created_at FROM drizzle.__drizzle_migrations ORDER BY id',
  );
  await writeFile(
    resolve(evidence, 'migration-verification' + suffix + '.json'),
    JSON.stringify(
      {
        status: 'PASS',
        database: url.pathname.slice(1),
        receiptSha256: sha(receiptText),
        tables,
        migrations: migrations.rows,
      },
      null,
      2,
    ) + '\n',
  );
  const fixturePath = resolve(evidence, 'runtime-fixture.json');
  const fixture = JSON.parse(await readFile(fixturePath, 'utf8'));
  if (fixture.database !== url.pathname.slice(1)) throw new Error('Fixture database mismatch');
  fixture.generatedReceiptSha256 = sha(receiptText);
  fixture.generatedBatch = inventory.batch;
  await writeFile(fixturePath, JSON.stringify(fixture, null, 2) + '\n');
  process.stdout.write('Generated schema and exact runtime privileges verified\n');
} finally {
  await client.end();
}
