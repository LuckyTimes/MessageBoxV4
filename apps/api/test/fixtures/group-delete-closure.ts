import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const sources = [
  'access/application/groups-policy',
  'access/application/groups-catalog.facade',
  'access/application/current-groups-catalog.facade',
  'access/infrastructure/persistence/drizzle-groups.repository',
  'messaging/application/group-references.facade',
  'messaging/infrastructure/persistence/group-references.query',
  'messaging/messaging.module',
  'messaging/index',
  'administration/application/delete-group.operation',
  'administration/application/delete-group.use-case',
  'administration/presentation/delete-group.controller',
  'administration/administration.module',
];
export async function groupDeletePins(): Promise<Readonly<Record<string, string>>> {
  const paths = sources.flatMap((path) =>
    ['src', 'dist'].map(
      (kind) => 'apps/api/' + kind + '/modules/' + path + (kind === 'src' ? '.ts' : '.js'),
    ),
  );
  paths.push(
    ...[
      'group-delete',
      'group-delete-state',
      'group-delete-closure',
      'user-group-policy-http',
      'user-policy-http-close',
    ].map((name) => 'apps/api/test/fixtures/' + name + '.ts'),
  );
  paths.push(
    ...[
      'user-group-policy-http-child',
      'user-group-policy-http-hooks',
      'group-delete-http-hooks',
    ].map((name) => 'apps/api/test/fixtures/' + name + '.mjs'),
  );
  const pins: Record<string, string> = {};
  for (const path of paths)
    pins[path] = createHash('sha256')
      .update(await readFile(new URL('../../../../' + path, import.meta.url)))
      .digest('hex');
  return Object.freeze(pins);
}
export async function recordGroupDeleteClosure(
  before: Readonly<Record<string, string>>,
  observation: unknown,
): Promise<void> {
  const after = await groupDeletePins(),
    drift = Object.keys(before).filter((path) => before[path] !== after[path]);
  const directory = new URL(
    '../../../../.cache/messagebox-v4/MB4-028/sequential-20261112/D-runtime/',
    import.meta.url,
  );
  await mkdir(directory, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', directory),
    JSON.stringify({ before, after, drift, observation }, null, 2) + '\n',
    { flag: 'wx' },
  );
  if (drift.length !== 0) throw new Error('Delete source/compiled closure drift');
}
