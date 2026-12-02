import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  readSuccessorFile,
  isSuccessorPolicyBatch,
  successorPolicyProfiles,
  verifySuccessorPolicy,
} from './successor-policy-runtime.mjs';

export { isSuccessorPolicyBatch };

const batches = Object.freeze({
  ...successorPolicyProfiles,
  '062_001': {
    receipt: '796b87993c06594d96619c08ce8e287c9e94d635957a6dbcb3bbb51aebed80ba',
    tables: 60,
    migrations: 74,
  },
  '058_002': {
    receipt: '45bffcf40b7df05bf3e0b821201bb377e314f7ccb81c7166967e8df90285626f',
    tables: 46,
    migrations: 41,
  },
  '058_001': {
    receipt: 'fcf3e9ecf424a45c18d0778aa15251eb7494ddd6e5cd9dc83a5cb254712b09c5',
    tables: 46,
    migrations: 39,
  },
  '041_001': {
    receipt: '7851329f83f9956ab24eebb1591b814754ae16dd7f728a8d99ff32b49a5de9ce',
    tables: 45,
    migrations: 37,
  },
  '040_001': {
    receipt: '6209faa625a4151317e01ea40181717b85473b0605b6bbbdeca44a224b7f723a',
    tables: 44,
    migrations: 35,
  },
  '039_007': {
    receipt: '3083c3930c5892316037e3db5228d001a6ccbe415874441c1fb92ea6a0c989b5',
    tables: 42,
    migrations: 33,
  },
  '045_003': {
    receipt: 'c5d35e2461be35c67f3992450a81cc13e181d2f1302bb27762372fe55a2c9ad3',
    tables: 39,
    migrations: 31,
  },
  '038_001': {
    receipt: 'd56018eb63ca058297f47d63cde50173d396214dff328abd4af324544f1999ed',
    tables: 39,
    migrations: 28,
  },
  '037_001': {
    receipt: '86ff8f3641d4674c5cc58c96e7cf2c11cf8ecd64f9f3fb5816066ec36c088eaa',
    tables: 39,
    migrations: 26,
  },
  '036_001': {
    receipt: '00912be3eb2ebc48960b9716e77b64400dad3fab85ad64180ea7facc205c5f95',
    tables: 39,
    migrations: 24,
  },
  '035_001': {
    receipt: '517b22369251a133436e7859f233b468ce10b42e86559e58aad02161beec227e',
    tables: 37,
    migrations: 22,
  },
  '034_001': {
    receipt: '925da3e18af4ce17d29646a828433e9e904fd2bfdd759b59d7a11b7818a28c10',
    tables: 36,
    migrations: 20,
  },

  '045_001': {
    receipt: 'e58eb8958dc7468967246ac362215d052b575ad768737db48e025f29f513cad6',
    tables: 34,
    migrations: 16,
  },
  '028_001': {
    receipt: 'f3313f1a3775ebab1cfc0c61ad49100c50c23f3382ee7fc5afc449815fd735f1',
    tables: 35,
    migrations: 18,
  },
});
const manifestSchema = z.object({
  marker: z.literal('messagebox-synthetic-database-v1'),
  database: z.literal('mb4_synthetic_verify'),
  runtimeUrl: z.url(),
  adminUrl: z.url().optional(),
  runId: z.string().optional(),
  generatedBatch: z.enum([
    ...Object.keys(successorPolicyProfiles),
    '062_001',
    '058_002',
    '058_001',
    '041_001',
    '040_001',
    '039_007',
    '045_003',
    '045_001',
    '028_001',
    '034_001',
    '035_001',
    '036_001',
    '037_001',
    '038_001',
  ]),
  generatedReceiptSha256: z.string().regex(/^[a-f0-9]{64}$/),
});
const receiptSchema = z.object({
  batch: z.string(),
  inventorySha256: z.string().regex(/^[a-f0-9]{64}$/),
  files: z.array(z.object({ path: z.string(), sha256: z.string().regex(/^[a-f0-9]{64}$/) })),
  tables: z.array(z.string()),
});
const verificationSchema = z.object({
  status: z.literal('PASS'),
  database: z.literal('mb4_synthetic_verify'),
  receiptSha256: z.string(),
  tables: z.array(z.unknown()),
  migrations: z.array(z.object({ hash: z.string() })),
});
const tableSchema = z.object({ schema: z.string(), name: z.string() });
const inventorySchema = z.object({
  batch: z.string(),
  tables: z.array(tableSchema),
});
const verifiedTablesSchema = z.array(
  tableSchema.extend({
    enabled: z.literal(true),
    forced: z.literal(true),
    owner: z.literal('mb4_migrator'),
  }),
);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const tableNames = (tables) => tables.map(({ schema, name }) => schema + '.' + name).sort();

async function verifyCurrentInventory(root, receipt, verification) {
  const source = JSON.parse(
    await readFile(new URL('scripts/database/security-inventory.json', root), 'utf8'),
  );
  const inventory = inventorySchema.parse(source);
  const names = JSON.stringify(receipt.tables.toSorted());
  if (
    receipt.batch !== inventory.batch ||
    sha(JSON.stringify(source)) !== receipt.inventorySha256 ||
    JSON.stringify(tableNames(inventory.tables)) !== names ||
    JSON.stringify(tableNames(verifiedTablesSchema.parse(verification.tables))) !== names
  )
    throw new Error('Policy migration inventory mismatch');
}
function verifyAdmissionCounts(receipt, verification, expected) {
  if (
    receipt.tables.length !== expected.tables ||
    verification.tables.length !== expected.tables ||
    verification.migrations.length !== expected.migrations ||
    verification.receiptSha256 !== expected.receipt
  )
    throw new Error('Policy migration verification mismatch');
}
export async function admittedPolicyReceipt() {
  const root = new URL('../../../../', import.meta.url),
    directory = new URL('.cache/messagebox-v4/MB4-020/', root);
  const manifestPath = '.cache/messagebox-v4/MB4-020/runtime-fixture.json';
  const manifestBytes = await readFile(new URL(manifestPath, root));
  const source = JSON.parse(manifestBytes);
  const manifest = manifestSchema.parse(source);
  const successor = isSuccessorPolicyBatch(manifest.generatedBatch);
  if (successor && !manifestBytes.equals(await readSuccessorFile(root, manifestPath)))
    throw new Error('Policy fixture manifest changed');
  const expected = batches[manifest.generatedBatch];
  const path = '.cache/messagebox-v4/MB4-020/generated-batch-' + manifest.generatedBatch + '.json';
  const bytes = successor
    ? await readSuccessorFile(root, path)
    : await readFile(new URL(path, root));
  if (sha(bytes) !== expected.receipt || manifest.generatedReceiptSha256 !== expected.receipt)
    throw new Error('Policy exact receipt mismatch');
  const receipt = receiptSchema.parse(JSON.parse(bytes.toString('utf8')));
  if (receipt.batch !== manifest.generatedBatch) throw new Error('Policy receipt batch mismatch');
  const verificationName = 'migration-verification-' + manifest.generatedBatch + '.json';
  const verificationPath = '.cache/messagebox-v4/MB4-020/' + verificationName;
  const verificationSource = JSON.parse(
    successor
      ? await readSuccessorFile(root, verificationPath)
      : await readFile(new URL(verificationName, directory)),
  );
  const verification = verificationSchema.parse(verificationSource);
  verifyAdmissionCounts(receipt, verification, expected);
  if (manifest.generatedBatch === '062_001' || successor)
    await verifyCurrentInventory(root, receipt, verification);
  if (successor) {
    const extra = await verifySuccessorPolicy(root, source, receipt, verificationSource);
    return { manifest, receiptPath: path, evidencePaths: [manifestPath, path, ...extra] };
  }
  for (const file of receipt.files) {
    if (
      !/^apps\/api\/drizzle\/(?:meta\/)?[a-zA-Z0-9_.-]+$/.test(file.path) ||
      sha(await readFile(new URL(file.path, root))) !== file.sha256
    )
      throw new Error('Policy migration artifact mismatch');
  }
  const sql = receipt.files
    .filter((file) => file.path.endsWith('.sql'))
    .sort((a, b) => a.path.localeCompare(b.path));
  if (
    sql.length !== expected.migrations ||
    sql.some((file, index) => verification.migrations[index]?.hash !== file.sha256)
  )
    throw new Error('Policy applied SQL hash mismatch');
  return { manifest, receiptPath: path, evidencePaths: [manifestPath, path, verificationPath] };
}
