import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Client } from 'pg';
import { z } from 'zod';

const root = new URL('../../../../', import.meta.url);
const databaseEvidence = '.cache/messagebox-v4/MB4-020/';
export const archiveEvidence = '.cache/messagebox-v4/MB4-038/archive-http-fixture-20261127/';
export const historicalArchiveManifest =
  archiveEvidence + 'input/accepted-040_001.runtime-fixture.json';
const runtime = databaseEvidence + 'runtime-fixture.json';
const receipt = databaseEvidence + 'generated-batch-042_001.json';
const applied = databaseEvidence + 'migration-verification-042_001.json';
const priorApplied = archiveEvidence + 'input/mb4-060-009.migration-verification-042_001.json';
const inventory = 'scripts/database/security-inventory.json';
const journal = 'apps/api/drizzle/meta/_journal.json';

const receiptSha = '5b243156be7fccddb8e2aaea7aa5eac38d644cdabd2133cddea45e6ecf275912';
const applySha = 'd7ee7a7d570cba1c8d6fad39a458057f3f42bd24f2c27bbbb9bea68768629583';
// The generated receipt and inventory were sealed by MB4-042. MB4-060/009 independently
// recorded their exact application. The runtime manifest is for the isolated MB4-038 DB.
const shaPins = {
  [runtime]: 'ec52ae604b8cc7139af4d240b34b526e86ef6ddd72669445ba8c0663c41ea93f',
  [receipt]: receiptSha,
  [applied]: applySha,
  [priorApplied]: applySha,
  [inventory]: 'cad8c66c16cb3159d26afe7fcb41abfb6bd163268778ef298072fa3e325f8d29',
  [journal]: 'cd8d672d72c7a9bea07e1e11b860c9aa7be31df083671ddea992f139473e5579',
} as const;

const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const migration = z.strictObject({ id: z.int().positive(), hash: digest, created_at: z.string() });
const ledger = z.array(migration).length(72);
const manifestSchema = z.object({
  marker: z.literal('messagebox-synthetic-database-v1'),
  runId: z.literal('mb4020_mb4038_archive_http'),
  database: z.literal('mb4_synthetic_verify'),
  runtimeUrl: z.url(),
  generatedBatch: z.literal('042_001'),
  generatedReceiptSha256: z.literal(receiptSha),
});
const receiptSchema = z.object({
  batch: z.literal('042_001'),
  files: z
    .array(
      z.object({
        path: z.string().regex(/^apps\/api\/drizzle\/(?:meta\/)?[a-zA-Z0-9_.-]+$/u),
        sha256: digest,
      }),
    )
    .length(145),
  tables: z.array(z.string()).length(59),
});
const appliedSchema = z.object({
  status: z.literal('PASS'),
  database: z.literal('mb4_synthetic_verify'),
  receiptSha256: z.literal(receiptSha),
  tables: z.array(z.unknown()).length(59),
  migrations: ledger,
});
const journalSchema = z.object({
  entries: z.array(z.object({ idx: z.int(), tag: z.string(), when: z.int() })).length(72),
});

async function admittedJson(path: string): Promise<unknown> {
  const bytes = await readFile(new URL(path, root));
  if (createHash('sha256').update(bytes).digest('hex') !== shaPins[path])
    throw new Error('Unadmitted archive history input: ' + path);
  return JSON.parse(bytes.toString('utf8'));
}

type Migration = z.infer<typeof migration>;
export interface ArchiveHistoryAdmission {
  readonly runtimeUrl: string;
  readonly expected: readonly Migration[];
  readonly pins: ReadonlyMap<string, string>;
}

export async function readArchiveHistoryAdmission(): Promise<ArchiveHistoryAdmission> {
  const manifest = manifestSchema.parse(await admittedJson(runtime));
  const generated = receiptSchema.parse(await admittedJson(receipt));
  const expected = appliedSchema.parse(await admittedJson(priorApplied));
  await admittedJson(applied);
  await admittedJson(inventory);
  const { entries } = journalSchema.parse(await admittedJson(journal));
  const hashes = new Map(generated.files.map(({ path, sha256 }) => [path, sha256]));
  const sql = new Map(
    entries.map(({ idx, tag, when }, index) => {
      const path = 'apps/api/drizzle/' + tag + '.sql';
      const row = expected.migrations[index];
      if (
        idx !== index ||
        row?.id !== index + 1 ||
        row.hash !== hashes.get(path) ||
        row.created_at !== String(when)
      )
        throw new Error('Unadmitted archive migration sequence: ' + path);
      return [path, row.hash];
    }),
  );
  if (hashes.size !== 145 || sql.size !== 72)
    throw new Error('Duplicate archive migration artifact');
  return {
    runtimeUrl: manifest.runtimeUrl,
    expected: expected.migrations,
    pins: new Map([...Object.entries(shaPins), ...hashes]),
  };
}
export async function verifyArchiveHistoryDatabase(
  db: Client,
  admission: ArchiveHistoryAdmission,
): Promise<readonly Migration[]> {
  const identity = await db.query(
    "SELECT current_database() = 'mb4_synthetic_verify' AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname='mb4_runtime' AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole) AND has_column_privilege('mb4_runtime', 'messaging.subjects', 'archived_at', 'UPDATE') AS admitted",
  );
  z.object({ admitted: z.literal(true) }).parse(identity.rows[0]);
  const actual = ledger.parse(
    (await db.query('SELECT id, hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id'))
      .rows,
  );
  if (JSON.stringify(actual) !== JSON.stringify(admission.expected))
    throw new Error('Actual archive history migration ledger differs from the admitted sequence');
  return actual;
}
