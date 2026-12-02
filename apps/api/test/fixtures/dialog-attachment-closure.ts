import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const production = [
  'media/domain/attachment-descriptors',
  'media/application/attachment-reference.facade',
  'media/infrastructure/attachment-reference.adapter',
  'media/infrastructure/persistence/attachments.table',
  'media/media.module',
  'media/index',
  'messaging/application/message-attachment-references.facade',
  'messaging/infrastructure/message-attachment-references.adapter',
  'messaging/infrastructure/persistence/messages.table',
  'messaging/messaging.module',
  'messaging/index',
  'messaging/application/dialog-list',
  'messaging/infrastructure/persistence/dialog-list.query',
  'messaging/infrastructure/persistence/dialog-list.mapper',
];
export async function attachmentPins(): Promise<Readonly<Record<string, string>>> {
  const paths = production.flatMap((name) =>
    ['src', 'dist'].map(
      (kind) => 'apps/api/' + kind + '/modules/' + name + (kind === 'src' ? '.ts' : '.js'),
    ),
  );
  paths.push(
    'packages/contracts/src/messagebox/dialog-list.ts',
    'packages/contracts/dist/messagebox/dialog-list.js',
    'apps/api/test/fixtures/user-group-policy-http.ts',
    'apps/api/test/fixtures/user-policy-http-events.ts',
    'apps/api/test/fixtures/user-group-policy-http-child.mjs',
    'apps/api/test/fixtures/dialog-attachment-owner-child.mjs',
    'apps/api/test/fixtures/user-policy-runtime-admission.mjs',
    'apps/api/test/fixtures/dialog-attachment-state.ts',
    'apps/api/test/fixtures/dialog-list-attachments.ts',
    'apps/api/test/fixtures/dialog-attachment-closure.ts',
    'apps/api/test/integration/dialog-list-attachments.spec.ts',
    'apps/api/test/integration/dialog-list-read-eligibility.spec.ts',
    '.cache/messagebox-v4/MB4-020/generated-batch-034_001.json',
    '.cache/messagebox-v4/MB4-020/migration-verification-034_001.json',
    '.cache/messagebox-v4/MB4-020/runtime-fixture.json',
  );
  const pins: Record<string, string> = {};
  for (const path of paths)
    pins[path] = createHash('sha256')
      .update(await readFile(new URL('../../../../' + path, import.meta.url)))
      .digest('hex');
  return Object.freeze(pins);
}
export async function recordAttachmentClosure(
  before: Readonly<Record<string, string>>,
  observation: unknown,
): Promise<void> {
  const after = await attachmentPins(),
    drift = Object.keys(before).filter((path) => before[path] !== after[path]);
  const dir = new URL(
    '../../../../.cache/messagebox-v4/MB4-034/sequential-20261113/F-runtime/',
    import.meta.url,
  );
  await mkdir(dir, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', dir),
    JSON.stringify({ before, after, drift, observation }, null, 2) + String.fromCharCode(10),
    { flag: 'wx' },
  );
  if (drift.length !== 0) throw new Error('Attachment source/compiled drift');
}
