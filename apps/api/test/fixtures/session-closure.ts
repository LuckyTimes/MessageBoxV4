import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const owners = [
  'messaging/application/dialog-sessions.facade',
  'messaging/application/dialog-sessions',
  'messaging/application/dialog-sessions.operation',
  'messaging/application/session-state.facade',
  'messaging/application/get-session-state.use-case',
  'messaging/application/pending-session-attachment',
  'messaging/infrastructure/persistence/drizzle-dialog-sessions.repository',
  'messaging/infrastructure/persistence/pending-session-attachment.adapter',
  'messaging/infrastructure/persistence/session-state.query',
  'messaging/presentation/dialog-sessions.controller',
  'messaging/infrastructure/persistence/contact-details.query',
  'messaging/infrastructure/persistence/dialog-list.mapper',
  'messaging/messaging.module',
  'messaging/index',
  'access/infrastructure/current-session-resource-authority',
  'identity/infrastructure/local-mutation-session.adapter',
  'identity/application/local-auth.facade',
];
export async function sessionPins(): Promise<Readonly<Record<string, string>>> {
  const files = owners.flatMap((owner) =>
    ['src', 'dist'].map(
      (kind) => 'apps/api/' + kind + '/modules/' + owner + (kind === 'src' ? '.ts' : '.js'),
    ),
  );
  files.push(
    'packages/contracts/src/messagebox/dialog-sessions.ts',
    'packages/contracts/dist/messagebox/dialog-sessions.js',
    'apps/api/test/fixtures/session-http.ts',
    'apps/api/test/fixtures/session-http-hooks.mjs',
    'apps/api/test/fixtures/session-close-fault.mjs',
    'apps/api/test/fixtures/session-immutable-child.mjs',
    'apps/api/test/fixtures/session-http-payload.ts',
    'apps/api/test/fixtures/session-state.ts',
    'apps/api/test/fixtures/session-closure.ts',
    'apps/api/test/fixtures/user-group-policy-http.ts',
    'apps/api/test/fixtures/user-group-policy-http-child.mjs',
    'apps/api/test/fixtures/user-policy-http-events.ts',
    'apps/api/test/fixtures/user-policy-runtime-admission.mjs',
    '.cache/messagebox-v4/MB4-020/runtime-fixture.json',
    '.cache/messagebox-v4/MB4-020/generated-batch-035_001.json',
    '.cache/messagebox-v4/MB4-020/migration-verification-035_001.json',
  );
  const pins: Record<string, string> = {};
  for (const file of files)
    pins[file] = createHash('sha256')
      .update(await readFile(new URL('../../../../' + file, import.meta.url)))
      .digest('hex');
  return Object.freeze(pins);
}
export async function recordSessionClosure(
  before: Readonly<Record<string, string>>,
  observation: unknown,
): Promise<void> {
  const after = await sessionPins(),
    drift = Object.keys(before).filter((path) => before[path] !== after[path]);
  const directory = new URL(
    '../../../../.cache/messagebox-v4/MB4-035/sequential-20261113/runtime/',
    import.meta.url,
  );
  await mkdir(directory, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', directory),
    JSON.stringify({ before, after, drift, observation }, null, 2) + String.fromCharCode(10),
    { flag: 'wx' },
  );
  if (drift.length !== 0) throw new Error('Actual session source/build closure drift');
}
