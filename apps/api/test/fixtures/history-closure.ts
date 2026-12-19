import { createHash, randomUUID } from 'node:crypto';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { admittedPolicyReceipt, isSuccessorPolicyBatch } from './user-policy-runtime-admission.mjs';
import {
  archiveEvidence,
  type ArchiveHistoryAdmission,
  historicalArchiveManifest,
  readArchiveHistoryAdmission,
} from './history-archive-admission.js';

const root = new URL('../../../../', import.meta.url);
const evidence = new URL('.cache/messagebox-v4/MB4-038/', root);
const oldPins = '.cache/messagebox-v4/MB4-037/final-current-closure-pins.json';
const canonicalManifest = '.cache/messagebox-v4/MB4-020/runtime-fixture.json';
const stages = ['A6', 'B9', 'C7', 'D10', 'E8', 'P2', 'F10', 'H10'] as const;
const extras = [
  '.cache/messagebox-v4/MB4-020/generated-batch-040_001.json',
  '.cache/messagebox-v4/MB4-020/migration-verification-040_001.json',
  '.cache/messagebox-v4/MB4-020/generated-batch-039_007.json',
  '.cache/messagebox-v4/MB4-020/migration-verification-039_007.json',
  'apps/api/test/integration/history-native-integration-unavailable.spec.ts',
  'apps/api/test/integration/history-native-refresh.spec.ts',
  'apps/api/test/fixtures/history-native-child.mjs',
  'apps/api/test/fixtures/history-native-hooks.mjs',
  'apps/api/test/fixtures/history-native-scope.mjs',
  'apps/api/test/fixtures/history-native-client.ts',
  'apps/api/test/fixtures/history-native-auth.ts',
  'apps/api/test/fixtures/history-native-fixture.ts',
  'apps/api/test/fixtures/history-native-barriers.ts',
  'apps/api/test/integration/history-native-race.spec.ts',
  'apps/api/test/integration/history-native-fault-scope.spec.ts',

  'apps/api/test/integration/history-http-cursor-recovery.spec.ts',
  'apps/api/test/fixtures/history-access-fixtures.ts',
  'apps/api/test/fixtures/history-context-writer.ts',
  'apps/api/test/integration/history-http-privacy.spec.ts',
  'apps/api/test/integration/history-http-cursor-context.spec.ts',
  '.cache/messagebox-v4/MB4-020/generated-batch-045_003.json',
  'apps/api/test/integration/history-http-reversal.spec.ts',
  'apps/api/src/modules/messaging/domain/history.ts',
  'apps/api/src/modules/messaging/infrastructure/history-access-predicate.ts',
  'apps/api/src/modules/messaging/infrastructure/cursor-cipher.ts',
  'apps/api/src/modules/access/application/access-read-plan.ts',
  'apps/api/src/modules/access/application/access-policy.ts',
  'apps/api/src/modules/access/infrastructure/access-policy-adapter.ts',
  'apps/api/src/modules/access/application/access-context.ts',
  'apps/api/src/modules/media/domain/attachment-descriptors.ts',
  'apps/api/src/modules/messaging/infrastructure/persistence/conversations.table.ts',
  'apps/api/src/modules/messaging/infrastructure/persistence/dialog-sessions.table.ts',
  'apps/api/src/modules/messaging/infrastructure/persistence/messages.table.ts',
  'apps/api/src/modules/messaging/infrastructure/persistence/subjects.table.ts',
  'apps/api/src/platform/database/transaction-scope.ts',
  'apps/api/src/shared/domain/domain-error.ts',
  'apps/api/src/modules/access/infrastructure/groups-policy-adapter.ts',
  'apps/api/src/modules/access/domain/groups-policy.ts',
  'apps/api/src/modules/access/infrastructure/persistence/groups-policy.table.ts',
  'apps/api/src/modules/identity/application/memberships.ts',
  'apps/api/src/modules/identity/infrastructure/persistence/drizzle-memberships.repository.ts',
  'apps/api/src/modules/identity/infrastructure/persistence/memberships.mapper.ts',
  'apps/api/src/modules/identity/infrastructure/persistence/memberships.table.ts',
  'apps/api/src/modules/identity/domain/memberships.ts',
  'apps/api/src/modules/identity/domain/memberships.repository.ts',
  'apps/api/src/modules/workspaces/workspaces.module.ts',
  'apps/api/src/modules/workspaces/application/workspace.facade.ts',
  'apps/api/src/modules/workspaces/application/workspace-lifecycle.facade.ts',
  'apps/api/src/modules/workspaces/application/workspace-lifecycle.repository.ts',
  'apps/api/src/modules/workspaces/infrastructure/persistence/drizzle-workspace-lifecycle.repository.ts',
  'apps/api/src/modules/workspaces/domain/workspace-lifecycle.entity.ts',
  'apps/api/src/modules/workspaces/domain/workspace-lifecycle.errors.ts',
  'apps/api/src/modules/workspaces/infrastructure/persistence/workspace-lifecycle.table.ts',
  'apps/api/src/modules/workspaces/infrastructure/persistence/workspace-lifecycle.mapper.ts',
  'apps/api/src/modules/workspaces/application/workspace-authority.facade.ts',
  'apps/api/test/fixtures/history-http.ts',
  'apps/api/test/fixtures/history-seed.ts',
  'apps/api/test/fixtures/history-datasets.ts',
  'apps/api/test/fixtures/history-state.ts',
  'apps/api/test/fixtures/history-closure.ts',
  'apps/api/test/fixtures/user-policy-runtime-admission.mjs',
  'apps/api/test/fixtures/user-group-policy-http.ts',
  'apps/api/test/fixtures/user-group-policy-http-child.mjs',
  'apps/api/test/fixtures/integration-scope-authority.ts',
  'apps/api/test/integration/integration-scope.spec.ts',
  'apps/api/src/app.module.ts',
  'apps/api/dist/app.module.js',
  'scripts/database/generate.mjs',
  'scripts/database/migrate.mjs',
  'scripts/database/security-inventory.json',
  '.cache/messagebox-v4/MB4-020/runtime-fixture.json',
  '.cache/messagebox-v4/MB4-020/generated-batch-038_001.json',
  '.cache/messagebox-v4/MB4-020/migration-verification-038_001.json',
];
const pinRows = z.array(z.object({ path: z.string() }));
const generated = z.object({ files: pinRows });
function admittedPath(path: string): boolean {
  return (
    /^(?:apps|packages|scripts|docker)\//u.test(path) ||
    extras.includes(path) ||
    path === 'compose.yaml' ||
    path === '.env.example'
  );
}
function add(files: Set<string>, supplied: string): void {
  const path = supplied.replace(/^prog\//u, '');
  if (!admittedPath(path)) return;
  files.add(path);
  if (path.startsWith('apps/api/src/') && path.endsWith('.ts') && !path.endsWith('.spec.ts'))
    files.add(path.replace('/src/', '/dist/').replace(/\.ts$/u, '.js'));
  if (
    path.startsWith('packages/contracts/src/') &&
    path.endsWith('.ts') &&
    !path.endsWith('.spec.ts')
  ) {
    files.add(path.replace('/src/', '/dist/').replace(/\.ts$/u, '.js'));
    files.add(path.replace('/src/', '/dist/').replace(/\.ts$/u, '.d.ts'));
  }
}
async function startupFiles(includeTests = false): Promise<readonly string[]> {
  const roots = [
    'apps/api/src',
    'apps/api/dist',
    'packages/contracts/src',
    'packages/contracts/dist',
  ];
  if (includeTests) roots.push('apps/api/test');
  const paths: string[] = [];
  for (const directory of roots) {
    const entries = await readdir(new URL(directory + '/', root), { recursive: true });
    for (const entry of entries)
      if (/\.(?:ts|js)$/u.test(entry) || (includeTests && /\.(?:mjs|mts)$/u.test(entry)))
        paths.push(directory + '/' + entry);
  }
  return paths.sort();
}
async function paths(additional: readonly string[]): Promise<ReadonlySet<string>> {
  const files = new Set<string>();
  const prior = pinRows.parse(JSON.parse(await readFile(new URL(oldPins, root), 'utf8')));
  for (const pin of prior) add(files, pin.path);
  for (const stage of stages) {
    const before = z
      .record(z.string(), z.string().nullable())
      .parse(
        JSON.parse(await readFile(new URL('phase-' + stage + '/preimages.json', evidence), 'utf8')),
      );
    for (const path of Object.keys(before)) add(files, path);
  }
  for (const path of extras) add(files, path);
  for (const path of additional) files.add(path);
  for (const path of await startupFiles()) files.add(path);
  const receipt = generated.parse(
    JSON.parse(
      await readFile(
        new URL('.cache/messagebox-v4/MB4-020/generated-batch-040_001.json', root),
        'utf8',
      ),
    ),
  );
  for (const pin of receipt.files) files.add(pin.path);
  return files;
}
async function hashFiles(files: ReadonlySet<string>): Promise<Readonly<Record<string, string>>> {
  const pins: Record<string, string> = {};
  for (const path of [...files].sort())
    pins[path] = createHash('sha256')
      .update(await readFile(new URL(path, root)))
      .digest('hex');
  return Object.freeze(pins);
}
async function collectHistoryPins(
  legacyManifest: string | undefined,
  additional: readonly string[] = [],
): Promise<Readonly<Record<string, string>>> {
  const pins = await hashFiles(await paths(additional));
  if (
    legacyManifest &&
    pins[legacyManifest] !== '7dda9c143cea3abf8847de70e682a56705b9a64231af0d369b61ebe1d9ba4789'
  )
    throw new Error('Actual accepted040_001 manifest changed');
  if (
    pins['.cache/messagebox-v4/MB4-020/generated-batch-038_001.json'] !==
    'd56018eb63ca058297f47d63cde50173d396214dff328abd4af324544f1999ed'
  )
    throw new Error('Actual accepted038 receipt changed');
  if (
    pins['.cache/messagebox-v4/MB4-020/generated-batch-045_003.json'] !==
    'c5d35e2461be35c67f3992450a81cc13e181d2f1302bb27762372fe55a2c9ad3'
  )
    throw new Error('Actual accepted045_003 receipt changed');
  if (
    pins['.cache/messagebox-v4/MB4-020/generated-batch-039_007.json'] !==
    '3083c3930c5892316037e3db5228d001a6ccbe415874441c1fb92ea6a0c989b5'
  )
    throw new Error('Actual accepted039_007 receipt changed');
  if (
    pins['.cache/messagebox-v4/MB4-020/generated-batch-040_001.json'] !==
    '6209faa625a4151317e01ea40181717b85473b0605b6bbbdeca44a224b7f723a'
  )
    throw new Error('Actual accepted040_001 receipt changed');
  return pins;
}
export async function historyPins(): Promise<Readonly<Record<string, string>>> {
  const { generatedBatch } = z
    .object({ generatedBatch: z.string() })
    .parse(JSON.parse(await readFile(new URL(canonicalManifest, root), 'utf8')));
  if (generatedBatch === '040_001') return collectHistoryPins(canonicalManifest);
  if (!isSuccessorPolicyBatch(generatedBatch))
    throw new Error('History closure batch not admitted');

  const admission = await admittedPolicyReceipt();
  if (admission.manifest.generatedBatch !== generatedBatch)
    throw new Error('History closure batch changed during admission');
  if (generatedBatch === '052_003')
    return hashFiles(
      new Set([
        ...(await startupFiles(true)),
        ...extras.filter((path) => !path.startsWith('.cache/')),
        'Makefile',
        'compose.yaml',
        '.env.example',
        'apps/api/tsconfig.build.json',
        'apps/api/vitest.config.ts',
        'docker/verification/messagebox-runners.sh',
        ...admission.evidencePaths,
      ]),
    );
  return collectHistoryPins(undefined, [
    'apps/api/test/fixtures/successor-policy-runtime.mjs',
    ...admission.evidencePaths,
  ]);
}
export async function archiveHistoryClosure(): Promise<{
  admission: ArchiveHistoryAdmission;
  pins: Readonly<Record<string, string>>;
}> {
  const admission = await readArchiveHistoryAdmission();
  const pins = await collectHistoryPins(historicalArchiveManifest, [
    historicalArchiveManifest,
    ...admission.pins.keys(),
    'apps/api/test/fixtures/history-archive-admission.ts',
    'apps/api/test/fixtures/history-archive-http.ts',
    'apps/api/test/integration/history-reference.spec.ts',
  ]);
  for (const [path, expected] of admission.pins)
    if (pins[path] !== expected) throw new Error('Unadmitted archive history artifact: ' + path);
  return { admission, pins };
}
export async function recordHistoryClosure(
  before: Readonly<Record<string, string>>,
  observation: unknown,
  archive = false,
): Promise<void> {
  const after = archive ? (await archiveHistoryClosure()).pins : await historyPins();
  const names = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  const drift = names.filter((path) => before[path] !== after[path]);
  const directory = archive
    ? new URL(archiveEvidence + 'runtime/', root)
    : new URL('runtime/', evidence);
  await mkdir(directory, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', directory),
    JSON.stringify({ before, after, drift, observation }, null, 2) + '\n',
    { flag: 'wx' },
  );
  if (drift.length > 0) throw new Error('Own history source/compiled/canonical closure drift');
}
