import { readNativeRecovery, verifyNativeRecovery } from './generation-recovery.mjs';
import { readFile, writeFile, mkdir, access, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { z } from '../../apps/api/node_modules/zod/index.js';

const policyBatch = '058_003';
const policyPath = 'scripts/database/attachment-binding-policy-058_001.sql';
const policySha = 'ee8afacf4ac23b615ec48cfab8f30c998de7bdb0707c1040b952b7eb762df9f3';
const identifier = z.string().regex(/^[a-z][a-z0-9_]*$/);
const schema = z.object({
  batch: z.string().regex(/^[0-9_]+$/),
  sources: z
    .array(
      z.object({
        path: z
          .string()
          .regex(
            /^apps\/api\/src\/modules\/[a-z-]+\/infrastructure\/persistence\/[a-z.-]+\.table\.ts$/,
          ),
        sha256: z.string().regex(/^[a-f0-9]{64}$/),
      }),
    )
    .min(1),
  tables: z
    .array(
      z.object({
        schema: identifier,
        name: identifier,
        privileges: z.array(z.enum(['SELECT', 'INSERT', 'UPDATE', 'DELETE'])),
        updateColumns: z.array(identifier).optional(),
        selectColumns: z.array(identifier).optional(),
      }),
    )
    .min(1),
  securityChanges: z
    .array(
      z.object({
        schema: identifier,
        name: identifier,
        previousSha256: z.string().regex(/^[a-f0-9]{64}$/),
        nextSha256: z.string().regex(/^[a-f0-9]{64}$/),
      }),
    )
    .optional(),
  previousReceipt: z
    .string()
    .regex(/^generated-batch(?:-[0-9_]+)?[.]json$/)
    .optional(),
  previousInventory: z
    .string()
    .regex(/^security-inventory-[0-9_]+[.]json$/)
    .optional(),
  emailCollation: z
    .object({
      schema: z.literal('pg_catalog'),
      name: z.literal('und-x-icu'),
      version: z.literal('153.128'),
    })
    .optional(),
  attachmentBindingPolicy: z
    .strictObject({ path: z.literal(policyPath), sha256: z.literal(policySha) })
    .optional(),
});
const root = resolve(import.meta.dirname, '../..');
const inventory = schema.parse(
  JSON.parse(await readFile(resolve(root, 'scripts/database/security-inventory.json'), 'utf8')),
);
const evidence = resolve(root, '.cache/messagebox-v4/MB4-020');
const output = resolve(root, 'apps/api/drizzle');
const sha = (text) => createHash('sha256').update(text).digest('hex');
const breakpoint = '\n--> statement-breakpoint\n';
const policy = inventory.attachmentBindingPolicy;
if ((inventory.batch === policyBatch) !== Boolean(policy))
  throw new Error('Attachment binding policy pin is required only for batch ' + policyBatch);
let policySql = '\n';
if (policy) {
  const path = resolve(root, policy.path);
  if ((await realpath(path)) !== path) throw new Error('Attachment binding policy path changed');
  const bytes = await readFile(path);
  if (sha(bytes) !== policy.sha256) throw new Error('Attachment binding policy SHA mismatch');
  const sql = bytes.toString('utf8');
  policySql = breakpoint + sql.replace(/\n(?=(?:ALTER|UPDATE|CREATE|REVOKE) )/g, breakpoint);
}
const inventorySha256 = sha(JSON.stringify(inventory));
const securitySha = (table) =>
  sha(
    JSON.stringify(
      Object.fromEntries(Object.entries(table ?? {}).sort(([a], [b]) => a.localeCompare(b))),
    ),
  );
await mkdir(evidence, { recursive: true });
const receiptPath = resolve(
  evidence,
  inventory.batch === '022_023_028'
    ? 'generated-batch.json'
    : 'generated-batch-' + inventory.batch + '.json',
);
try {
  const prior = JSON.parse(await readFile(receiptPath, 'utf8'));
  if (prior.inventorySha256 !== inventorySha256)
    throw new Error('Different batch requires explicit new receipt and reviewed migration scope');
  for (const file of prior.files) {
    if (sha(await readFile(resolve(root, file.path))) !== file.sha256)
      throw new Error('Generated evidence changed');
  }
  process.stdout.write('Existing exact generation receipt verified\n');
  process.exit(0);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
for (const source of inventory.sources) {
  if (sha(await readFile(resolve(root, source.path))) !== source.sha256)
    throw new Error('Source changed before generation: ' + source.path);
}
const recovery = await readNativeRecovery(root, evidence, inventory, process.argv.slice(2));
let existingNative = false;
let previousEntries = [];
if (inventory.previousReceipt) {
  const previous = JSON.parse(await readFile(resolve(evidence, inventory.previousReceipt), 'utf8'));
  for (const file of previous.files) {
    const bytes =
      recovery && file.path === 'apps/api/drizzle/meta/_journal.json'
        ? recovery.oldJournalText
        : await readFile(resolve(root, file.path));
    if (sha(bytes) !== file.sha256) throw new Error('Previous migration artifact changed');
  }
  const oldInventory = JSON.parse(
    await readFile(resolve(evidence, inventory.previousInventory), 'utf8'),
  );
  for (const table of oldInventory.tables) {
    const current = inventory.tables.find(
      (item) => item.schema === table.schema && item.name === table.name,
    );
    if (JSON.stringify(current) !== JSON.stringify(table)) {
      const changes = (inventory.securityChanges ?? []).filter(
        (change) => change.schema === table.schema && change.name === table.name,
      );
      if (
        changes.length !== 1 ||
        changes[0].previousSha256 !== securitySha(table) ||
        changes[0].nextSha256 !== securitySha(current)
      )
        throw new Error('Existing security admission changed without exact reviewed transition');
    }
  }
  for (const change of inventory.securityChanges ?? []) {
    const before = oldInventory.tables.find(
      (table) => table.schema === change.schema && table.name === change.name,
    );
    const after = inventory.tables.find(
      (table) => table.schema === change.schema && table.name === change.name,
    );
    if (
      !before ||
      !after ||
      change.previousSha256 === change.nextSha256 ||
      securitySha(before) !== change.previousSha256 ||
      securitySha(after) !== change.nextSha256
    )
      throw new Error('Unexpected reviewed security transition');
  }
  const journalText =
    recovery?.oldJournalText ?? (await readFile(resolve(output, 'meta/_journal.json'), 'utf8'));
  previousEntries = JSON.parse(journalText).entries;
  await writeFile(resolve(evidence, 'journal-before-' + inventory.batch + '.json'), journalText, {
    flag: 'wx',
  });
} else {
  try {
    await access(resolve(output, 'meta/_journal.json'));
    const native = JSON.parse(await readFile(resolve(evidence, 'native-generation.json'), 'utf8'));
    for (const file of native.files) {
      if (sha(await readFile(resolve(root, file.path))) !== file.sha256)
        throw new Error('Native recovery hash mismatch');
    }
    existingNative = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
const offset = previousEntries.length;
const config = resolve(evidence, 'generation.config.ts');
await writeFile(
  config,
  'export default ' +
    JSON.stringify({
      dialect: 'postgresql',
      schema: inventory.sources.map((source) => resolve(root, source.path)),
      out: './drizzle',
      casing: 'snake_case',
    }) +
    ';\n',
);
function generate(name, custom = false) {
  const args = [
    '--filter',
    '@app/api',
    'exec',
    'drizzle-kit',
    'generate',
    '--config',
    config,
    '--name',
    name,
  ];
  if (custom) args.push('--custom');
  const result = spawnSync('pnpm', args, { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) throw new Error('Drizzle generation failed');
}
const previousSnapshotPath =
  offset > 0
    ? resolve(output, 'meta/' + String(offset - 1).padStart(4, '0') + '_snapshot.json')
    : undefined;
const previousSnapshotHash = previousSnapshotPath
  ? sha(await readFile(previousSnapshotPath))
  : undefined;
if (!existingNative && !recovery) generate('mb4_foundation_' + inventory.batch);
const firstJournal = JSON.parse(await readFile(resolve(output, 'meta/_journal.json'), 'utf8'));
const nativeDelta = firstJournal.entries.length - offset;
if (nativeDelta !== 1 && !(nativeDelta === 0 && inventory.previousReceipt && previousSnapshotPath))
  throw new Error('Unexpected native migration count');
if (previousSnapshotPath && sha(await readFile(previousSnapshotPath)) !== previousSnapshotHash)
  throw new Error('Previous snapshot changed');
if (JSON.stringify(firstJournal.entries.slice(0, offset)) !== JSON.stringify(previousEntries))
  throw new Error('Previous journal prefix changed before security generation');
const securityIndex = firstJournal.entries.length;
const snapshot = JSON.parse(
  await readFile(
    resolve(output, 'meta/' + String(securityIndex - 1).padStart(4, '0') + '_snapshot.json'),
    'utf8',
  ),
);
const expected = inventory.tables.map((table) => table.schema + '.' + table.name).sort();
if (JSON.stringify(Object.keys(snapshot.tables).sort()) !== JSON.stringify(expected))
  throw new Error('Generated table inventory does not match reviewed batch');
generate('mb4_security_' + inventory.batch, true);
const journal = JSON.parse(await readFile(resolve(output, 'meta/_journal.json'), 'utf8'));
if (journal.entries.length !== securityIndex + 1)
  throw new Error('Unexpected security migration count');
await verifyNativeRecovery(root, recovery);
const securityPath = resolve(output, journal.entries[securityIndex].tag + '.sql');
const empty = await readFile(securityPath, 'utf8');
if (empty.trim() && !empty.trim().startsWith('-- Custom SQL migration file'))
  throw new Error('Refusing to replace existing migration content');
if (JSON.stringify(journal.entries.slice(0, offset)) !== JSON.stringify(previousEntries))
  throw new Error('Previous journal prefix changed');
const statements = [];
for (const table of inventory.tables) {
  const name = '"' + table.schema + '"."' + table.name + '"';
  statements.push(
    'ALTER TABLE ' + name + ' ENABLE ROW LEVEL SECURITY;',
    'ALTER TABLE ' + name + ' FORCE ROW LEVEL SECURITY;',
    'REVOKE ALL ON TABLE ' + name + ' FROM PUBLIC, mb4_runtime;',
    'GRANT USAGE ON SCHEMA "' + table.schema + '" TO mb4_runtime;',
  );
  if (table.privileges.length)
    statements.push(
      'GRANT ' + table.privileges.join(', ') + ' ON TABLE ' + name + ' TO mb4_runtime;',
    );
  if (table.selectColumns?.length)
    statements.push(
      'GRANT SELECT (' +
        table.selectColumns.map((name) => '"' + name + '"').join(', ') +
        ') ON TABLE ' +
        name +
        ' TO mb4_runtime;',
    );
  if (table.updateColumns?.length)
    statements.push(
      'GRANT UPDATE (' +
        table.updateColumns.map((name) => '"' + name + '"').join(', ') +
        ') ON TABLE ' +
        name +
        ' TO mb4_runtime;',
    );
}
await writeFile(
  securityPath,
  `-- Generated from reviewed security inventory ${inventorySha256}\n${statements.join(breakpoint)}${policySql}`,
);
const relativePaths = [
  'apps/api/drizzle/meta/_journal.json',
  ...journal.entries.map(
    (entry) => 'apps/api/drizzle/meta/' + String(entry.idx).padStart(4, '0') + '_snapshot.json',
  ),
  ...journal.entries.map((entry) => 'apps/api/drizzle/' + entry.tag + '.sql'),
];
const files = await Promise.all(
  relativePaths.map(async (path) => ({ path, sha256: sha(await readFile(resolve(root, path))) })),
);
if (policy) files.push(policy);
await writeFile(
  receiptPath,
  JSON.stringify({ inventorySha256, batch: inventory.batch, files, tables: expected }, null, 2) +
    '\n',
);
process.stdout.write('Generated exact native and security migrations\n');
