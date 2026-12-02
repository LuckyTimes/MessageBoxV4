import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const sources = [
  'access/application/account-group-policy.facade',
  'access/application/account-group-policy-state',
  'access/application/account-group-policy-changes',
  'access/application/current-account-group-policy.facade',
  'access/infrastructure/persistence/account-group-policy.reader',
  'access/application/access-policy',
  'access/infrastructure/access-policy-adapter',
  'administration/application/account-group-policy-changes',
  'administration/application/account-group-policy.operation',
  'administration/application/manage-account-groups.use-case',
  'administration/presentation/account-group-policy.controller',
];
export async function accountPolicyPins(): Promise<Readonly<Record<string, string>>> {
  const pins: Record<string, string> = {};
  const paths = sources.flatMap((path) =>
    ['src', 'dist'].map(
      (kind) => 'apps/api/' + kind + '/modules/' + path + (kind === 'src' ? '.ts' : '.js'),
    ),
  );
  paths.push(
    ...[
      'account-group-policy',
      'account-group-policy-state',
      'account-group-policy-closure',
      'user-group-policy-http',
      'user-policy-http-response',
    ].map((name) => 'apps/api/test/fixtures/' + name + '.ts'),
  );
  paths.push(
    ...['', '-races', '-rollback'].map(
      (suffix) => 'apps/api/test/integration/account-group-policy' + suffix + '.spec.ts',
    ),
  );
  for (const path of paths)
    pins[path] = createHash('sha256')
      .update(await readFile(new URL('../../../../' + path, import.meta.url)))
      .digest('hex');
  return Object.freeze(pins);
}
export async function recordAccountPolicyClosure(
  before: Readonly<Record<string, string>>,
  observation: unknown,
): Promise<void> {
  const after = await accountPolicyPins();
  const drift = Object.keys(before).filter((path) => before[path] !== after[path]);
  const directory = new URL(
    '../../../../.cache/messagebox-v4/MB4-028/sequential-20261112/C-runtime/',
    import.meta.url,
  );
  await mkdir(directory, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', directory),
    JSON.stringify({ before, after, drift, observation }, null, 2) + '\n',
    { flag: 'wx' },
  );
  if (drift.length !== 0) throw new Error('Account source or compiled closure drift');
}
