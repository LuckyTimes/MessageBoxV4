import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { z } from 'zod';

export const successorPolicyProfiles = Object.freeze({
  '058_003': Object.freeze({
    receipt: '29259afea45921ad5f068f945cb2014e87dde2e4e488122f078aa97f1adc5455',
    inventory: '4361e40d9bf98afbdc0815be98766b7e2e18eb54e2132df0a957ef75484c6306',
    previous: '062_001',
    priorReceiptSha: '796b87993c06594d96619c08ce8e287c9e94d635957a6dbcb3bbb51aebed80ba',
    priorJournalSha: '9a6262d619b867ebd984762417727d1bf4754cdad53a2dcfe0cb703ef001abbb',
    migrations: 76,
    tables: 60,
    policyPath: 'scripts/database/attachment-binding-policy-058_001.sql',
  }),
  '061_003': Object.freeze({
    receipt: '1470d94db3ed7a6819a1beea4ad24a57b005a9953f3ef06e639645b51de2abd8',
    inventory: 'e5e06ddfebf8030b3e1f077afd635eb0e81dfaff871df8f1e84c52c50faaff43',
    previous: '064_001',
    priorReceiptSha: 'c72ed634b535acfaa764bde32eb70c24e701edb377ba968c7db464bf77102463',
    priorJournalSha: '323857b3f4ccb9c61e651a3e9cd63cf328365b24bcb7885fe9ff99bf3fb93163',
    migrations: 80,
    tables: 62,
  }),
  '052_001': Object.freeze({
    receipt: '8726c738eaef0889629701003a6e555025f63cd23e4a73306c2f99fb18c6789c',
    inventory: 'e0f7e4d7f3fa3418ea458a636fec6ae423a2d69d9cb8352feee4c1f965d921db',
    previous: '061_003',
    priorReceiptSha: '1470d94db3ed7a6819a1beea4ad24a57b005a9953f3ef06e639645b51de2abd8',
    priorJournalSha: 'e8cf47da2ad6eceb4d76b96d590266d5488c727ffa0bb9db39c9e9f4b1d70688',
    migrations: 82,
    tables: 64,
  }),
  '053_001': Object.freeze({
    receipt: 'ad8af4cdfca0d5e4403f0e287d4c5b49976ce0fee2b1198119962934d1d7f21c',
    inventory: '7a2934ce17474c5d9edf725d9098c966ab6e360d1147319243b9967cf7766fdb',
    previous: '052_001',
    priorReceiptSha: '8726c738eaef0889629701003a6e555025f63cd23e4a73306c2f99fb18c6789c',
    priorJournalSha: 'c18a8c33930f3fe37b987491d901d03dfafdf2d278388f0b8800f84f971058ec',
    migrations: 84,
    tables: 66,
  }),
  '083_002': Object.freeze({
    receipt: 'fb64ef3bc695cba51e0c75eb3dab3331eea4fb2ba6c85d2fa71634330bf47975',
    inventory: 'eaf6fc9e8be19d955798a7f25e01ab1537fbd09c01f0041084ecc97db96dc68e',
    previous: '053_001',
    priorReceiptSha: 'ad8af4cdfca0d5e4403f0e287d4c5b49976ce0fee2b1198119962934d1d7f21c',
    priorJournalSha: 'a8538908758401fa029761a7be76a4d63f7e9512b6148151f9088eebcf29eafd',
    migrations: 86,
    tables: 67,
  }),
  '052_002': Object.freeze({
    receipt: 'f42ff2ab6423a8b204f61c36781b8c0d8a9c776090a469615b4472ad35ebeba4',
    inventory: '6fbb349331bc2b6d5bb97c5ebe06599e91757a333fd358662a8ea96c411888a4',
    previous: '083_002',
    priorReceiptSha: 'fb64ef3bc695cba51e0c75eb3dab3331eea4fb2ba6c85d2fa71634330bf47975',
    priorJournalSha: '67e46769566bd0a01d167cd16c8a89efbed2404288f55ed8296da6d6e45d8b74',
    migrations: 88,
    tables: 68,
  }),
  '078_001': Object.freeze({
    receipt: '9fa907e987b474f6a7ed730c8311755f0c2a8abc0b16b5249ac3a9d0670335e8',
    inventory: '8e44bbe949d0dba19369fd46ed5bcfac3a63f88b1f0b381727a8beab905ccfd2',
    previous: '052_002',
    priorReceiptSha: 'f42ff2ab6423a8b204f61c36781b8c0d8a9c776090a469615b4472ad35ebeba4',
    priorJournalSha: '5426780733940010fe2fe3131afbaff5c211a4f08c07bba83db7c3edccf0f4a5',
    migrations: 90,
    tables: 69,
  }),
  '106_001': Object.freeze({
    receipt: '728bcd6b2d4ddaba7543cc2f222c359459501809503c3ba51282448a662e04fc',
    inventory: 'adae4f770a92bd847e5e162ad9eaf9341a0e8a0c8bac4ec2ce3284a03c6502cb',
    previous: '106_000',
    priorReceiptSha: '33ec9d1b61b36ce4bc3de84f02eab351d3f00ab2b93aba46c9c66ae9f5e3d7b6',
    priorJournalSha: 'b8b2e392b9d75223007a34ae0f6be4aff5985397b0fe02f5fa2f85e204463147',
    migrations: 94,
    tables: 75,
  }),
  '107_001': Object.freeze({
    receipt: '013b622935166b1d4fd46e6c7c0b53915b19bec85a580bbf239552cde16b144b',
    inventory: '5668b393daafa5cb04f3f34da3a3ef8efcb08505189fb7c7693bcdfe2dd9116a',
    previous: '106_001',
    priorReceiptSha: '728bcd6b2d4ddaba7543cc2f222c359459501809503c3ba51282448a662e04fc',
    priorJournalSha: '6658a28550102cb4e7a8b39632452cc9ef9f4df25134fb682ff59a8e5fef6c11',
    migrations: 96,
    tables: 76,
  }),
  '052_003': Object.freeze({
    receipt: '33dc86dd28383fb6d34fcf07c35e0a475f919e23e9ce41bedff43191190820e8',
    inventory: 'e8bc30b1deeb6eaf67d4dc229c5721e522331cf4c32662455c54c1a253b2cdc3',
    previous: '120_001',
    priorReceiptSha: '67d47f375772314e978dacbcfca616a957f2b9d0f61f87767ab6336c2642f737',
    priorJournalSha: '08229d44df0635a79a30a48585be01eb06f3c79f60dab1701c6ff7b8f322da1f',
    migrations: 108,
    tables: 83,
  }),
});

export function isSuccessorPolicyBatch(batch) {
  return typeof batch === 'string' && Object.hasOwn(successorPolicyProfiles, batch);
}
const evidence = '.cache/messagebox-v4/MB4-020/';
const inventoryPath = 'scripts/database/security-inventory.json';
const journalPath = 'apps/api/drizzle/meta/_journal.json';
const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const entry = z.object({ idx: z.int(), tag: z.string(), when: z.int() });
const ladder = z.array(z.object({ id: z.int(), hash: digest, created_at: z.string() }));
const identifier = z.string().regex(/^[a-z][a-z0-9_]*$/u);
const inventorySchema = z.object({
  batch: z.string(),
  previousReceipt: z.string(),
  previousInventory: z.string(),
  sources: z.array(z.object({ path: z.string(), sha256: digest })),
  tables: z.array(z.object({ schema: identifier, name: identifier })),
});

export async function readSuccessorFile(root, path) {
  const url = new URL(path, root);
  if (!url.href.startsWith(root.href) || (await realpath(url)) !== fileURLToPath(url))
    throw new Error('Successor fixture path is outside its exact namespace');
  return readFile(url);
}

async function readPinned(root, path, expected) {
  const bytes = await readSuccessorFile(root, path);
  if (sha(bytes) !== expected) throw new Error('Successor fixture artifact mismatch: ' + path);
  return bytes;
}

async function readLadder(root, receipt, profile, priorJournal) {
  const { migrations, policyPath } = profile;
  const pins = new Map(receipt.files.map(({ path, sha256 }) => [path, sha256]));
  const journal = z.object({ entries: z.array(entry).length(migrations) });
  const current = journal.parse(
    JSON.parse(await readPinned(root, journalPath, pins.get(journalPath))),
  );
  const prior = z
    .object({ entries: z.array(entry).length(migrations - 2) })
    .parse(JSON.parse(await readPinned(root, priorJournal, profile.priorJournalSha)));
  if (JSON.stringify(prior.entries) !== JSON.stringify(current.entries.slice(0, -2)))
    throw new Error('Successor fixture predecessor ladder mismatch');

  const paths = new Set([journalPath]);
  if (policyPath) paths.add(policyPath);
  const rows = current.entries.map(({ idx, tag, when }, index) => {
    const prefix = String(index).padStart(4, '0');
    if (idx !== index || !tag.startsWith(prefix + '_') || !/^\d{4}_[a-z0-9_-]+$/u.test(tag))
      throw new Error('Successor fixture journal order mismatch');
    const sql = 'apps/api/drizzle/' + tag + '.sql';
    paths.add(sql);
    paths.add('apps/api/drizzle/meta/' + prefix + '_snapshot.json');
    return { id: index + 1, hash: digest.parse(pins.get(sql)), created_at: String(when) };
  });
  if (pins.size !== paths.size || receipt.files.length !== paths.size)
    throw new Error('Successor fixture artifact set mismatch');
  await Promise.all([...paths].map((path) => readPinned(root, path, pins.get(path))));
  return { rows, paths };
}

function successorUrl(value, role) {
  const url = new URL(value);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    url.hostname !== '127.0.0.1' ||
    url.port !== '15433' ||
    url.pathname !== '/mb4_synthetic_verify' ||
    url.username !== role ||
    !url.password ||
    url.search ||
    url.hash
  )
    throw new Error('Successor fixture synthetic database target mismatch');
  return url.href;
}

async function queryTarget(url, role, runId, inspect) {
  const db = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: 1000,
    statement_timeout: 5000,
  });
  try {
    await db.connect();
    const { rows } = await db.query(
      `SELECT current_database() = 'mb4_synthetic_verify'
        AND inet_server_addr() = '127.0.0.1'::inet AND inet_server_port() = 15433
        AND current_user::text = $1 AND session_user = current_user
        AND EXISTS (
          SELECT 1 FROM pg_database
          WHERE datname = current_database()
            AND shobj_description(oid, 'pg_database') = 'messagebox-fixture:' || $2
        ) AS admitted
       FROM pg_roles WHERE rolname = current_user`,
      [role, runId],
    );
    if (rows[0]?.admitted !== true) throw new Error('Successor fixture database run mismatch');
    await inspect(db);
  } finally {
    await db.end();
  }
}

async function verifyRuntimeRole(db) {
  const { rows } = await db.query(
    `SELECT NOT rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole
      AND NOT rolinherit AND rolcanlogin
      AND NOT pg_has_role(current_user, 'mb4_migrator', 'MEMBER')
      AND NOT has_schema_privilege(current_user, 'drizzle', 'USAGE')
      AND NOT has_schema_privilege(current_user, 'public', 'CREATE') AS admitted
     FROM pg_roles WHERE rolname = current_user`,
  );
  if (rows[0]?.admitted !== true) throw new Error('Successor fixture runtime role mismatch');
}

async function verifyApplied(db, expected, inventory) {
  const migrator = await db.query(
    `SELECT NOT rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole
      AND NOT rolinherit AND rolcanlogin AS admitted FROM pg_roles WHERE rolname = 'mb4_migrator'`,
  );
  if (migrator.rows[0]?.admitted !== true)
    throw new Error('Successor fixture migration role mismatch');
  const { rows } = await db.query(
    'SELECT id, hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id',
  );
  if (JSON.stringify(ladder.parse(rows)) !== JSON.stringify(expected))
    throw new Error('Successor fixture live applied SQL mismatch');
  const observed = await db.query(
    `SELECT ns.nspname AS schema, c.relname AS name
     FROM pg_class c JOIN pg_namespace ns ON ns.oid = c.relnamespace
     WHERE c.relkind IN ('r', 'p') AND c.relforcerowsecurity
       AND c.relrowsecurity AND pg_get_userbyid(c.relowner) = 'mb4_migrator'
       AND pg_get_userbyid(ns.nspowner) = 'mb4_migrator'`,
  );
  const names = (tables) =>
    JSON.stringify(tables.map(({ schema, name }) => schema + '.' + name).sort());
  if (names(observed.rows) !== names(inventory.tables))
    throw new Error('Successor fixture live schema mismatch');
}

export async function verifySuccessorPolicy(root, manifest, receipt, verification) {
  const profile = successorPolicyProfiles[receipt.batch];
  const priorJournal = evidence + 'journal-before-' + receipt.batch + '.json';
  const priorReceiptName = 'generated-batch-' + profile.previous + '.json';
  const priorReceipt = evidence + priorReceiptName;
  const appliedPath = evidence + 'migration-verification-' + receipt.batch + '.json';
  const runId = z
    .string()
    .regex(/^mb4020_[a-z0-9_]+$/u)
    .parse(manifest.runId);
  const admin = successorUrl(manifest.adminUrl, 'mb4_fixture_admin');
  const runtime = successorUrl(manifest.runtimeUrl, 'mb4_runtime');
  if (process.env.DATABASE_URL !== undefined && new URL(process.env.DATABASE_URL).href !== runtime)
    throw new Error('Successor fixture actual runtime target mismatch');

  const source = JSON.parse(await readPinned(root, inventoryPath, profile.inventory));
  const inventory = inventorySchema.parse(source);
  if (
    inventory.batch !== receipt.batch ||
    inventory.previousReceipt !== priorReceiptName ||
    inventory.previousInventory !== 'security-inventory-' + profile.previous + '.json' ||
    sha(JSON.stringify(source)) !== receipt.inventorySha256
  )
    throw new Error('Successor fixture inventory mismatch');
  await Promise.all(inventory.sources.map(({ path, sha256 }) => readPinned(root, path, sha256)));
  await readPinned(root, priorReceipt, profile.priorReceiptSha);
  const { rows, paths } = await readLadder(root, receipt, profile, priorJournal);
  if (JSON.stringify(ladder.parse(verification.migrations)) !== JSON.stringify(rows))
    throw new Error('Successor fixture recorded applied SQL mismatch');

  await queryTarget(admin, 'mb4_fixture_admin', runId, (db) => verifyApplied(db, rows, inventory));
  await queryTarget(runtime, 'mb4_runtime', runId, verifyRuntimeRole);
  return [
    inventoryPath,
    priorJournal,
    priorReceipt,
    appliedPath,
    ...paths,
    ...inventory.sources.map(({ path }) => path),
  ];
}
