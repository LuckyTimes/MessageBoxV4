import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const sources = [
  'access/application/send-eligibility.facade',
  'access/application/send-account-facts.registry',
  'access/application/send-eligibility-input',
  'access/application/send-eligibility-facts',
  'access/application/current-send-eligibility.facade',
  'access/domain/access-policy',
  'access/access.module',
  'access/index',
  'connections/connections.module',
  'connections/infrastructure/current-send-accounts',
];
export async function eligibilityPins(): Promise<Readonly<Record<string, string>>> {
  const paths = sources.flatMap((path) =>
    ['src', 'dist'].map(
      (kind) => 'apps/api/' + kind + '/modules/' + path + (kind === 'src' ? '.ts' : '.js'),
    ),
  );
  paths.push(
    'apps/api/test/fixtures/send-eligibility-child.mjs',
    'apps/api/test/fixtures/user-group-policy-http-child.mjs',
    'apps/api/test/fixtures/user-policy-runtime-admission.mjs',
  );
  paths.push(
    ...[
      'send-eligibility',
      'send-eligibility-state',
      'send-eligibility-closure',
      'user-group-policy-http',
      'user-policy-http-events',
    ].map((name) => 'apps/api/test/fixtures/' + name + '.ts'),
  );
  const result: Record<string, string> = {};
  for (const path of paths)
    result[path] = createHash('sha256')
      .update(await readFile(new URL('../../../../' + path, import.meta.url)))
      .digest('hex');
  return Object.freeze(result);
}
export async function recordEligibilityClosure(
  before: Readonly<Record<string, string>>,
  observation: unknown,
): Promise<void> {
  const after = await eligibilityPins(),
    drift = Object.keys(before).filter((path) => before[path] !== after[path]);
  const dir = new URL(
    '../../../../.cache/messagebox-v4/MB4-028/sequential-20261112/E-runtime/',
    import.meta.url,
  );
  await mkdir(dir, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', dir),
    JSON.stringify({ before, after, drift, observation }, null, 2) + '\n',
    { flag: 'wx' },
  );
  if (drift.length !== 0) throw new Error('Eligibility source/compiled closure drift');
}
