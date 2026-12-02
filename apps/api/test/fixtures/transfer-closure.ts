import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { z } from 'zod';
const root = new URL('../../../../', import.meta.url);
const evidence = new URL('.cache/messagebox-v4/MB4-036/sequential-20261113/', root);
const extras = [
  'apps/api/test/fixtures/user-group-policy-http-hooks.mjs',
  'apps/api/src/modules/identity/application/local-mutation-session.facade.ts',
  'apps/api/dist/modules/identity/application/local-mutation-session.facade.js',
  'apps/api/src/modules/identity/infrastructure/local-mutation-session.adapter.ts',
  'apps/api/dist/modules/identity/infrastructure/local-mutation-session.adapter.js',
  'apps/api/src/modules/identity/infrastructure/persistence/local-session-lookup.ts',
  'apps/api/dist/modules/identity/infrastructure/persistence/local-session-lookup.js',
  'apps/api/src/modules/administration/application/manage-user-group-policy.use-case.ts',
  'apps/api/dist/modules/administration/application/manage-user-group-policy.use-case.js',

  'apps/api/test/fixtures/transfer-race-support.ts',
  'apps/api/test/integration/dialog-transfer-races.spec.ts',
  'apps/api/test/integration/dialog-transfer-call-guard.spec.ts',
  'apps/api/test/fixtures/transfer-command-child.mjs',
  'apps/api/test/fixtures/transfer-session-hook-bridge.mjs',
  'apps/api/test/fixtures/transfer-get-hooks.mjs',
  'apps/api/test/fixtures/session-http-hooks.mjs',
  'apps/api/test/fixtures/session-close-fault.mjs',
  'apps/api/test/integration/dialog-transfer-protocol.spec.ts',
  'apps/api/test/integration/dialog-transfer-faults.spec.ts',
  'apps/api/test/integration/dialog-transfer-get-plan.spec.ts',
  'apps/api/src/platform/database/database.module.ts',
  'apps/api/dist/platform/database/database.module.js',
  'apps/api/src/modules/identity/application/local-auth.ts',
  'apps/api/dist/modules/identity/application/local-auth.js',

  'apps/api/src/platform/http/errors.ts',
  'apps/api/dist/platform/http/errors.js',
  'packages/contracts/src/messagebox/errors.ts',
  'packages/contracts/dist/messagebox/errors.js',
  'apps/api/test/integration/channel-consent-aba-recovery.spec.ts',
  'apps/api/test/fixtures/transfer-http.ts',
  'apps/api/test/fixtures/transfer-state.ts',
  'apps/api/test/fixtures/transfer-closure.ts',
  'apps/api/test/fixtures/transfer-consent-child.mjs',
  'apps/api/test/fixtures/user-group-policy-http.ts',
  'apps/api/test/fixtures/user-group-policy-http-child.mjs',
  'apps/api/test/fixtures/user-policy-http-events.ts',
  'apps/api/test/fixtures/user-policy-runtime-admission.mjs',
  'apps/api/test/fixtures/user-policy-http-close.ts',
  'apps/api/test/fixtures/session-state.ts',
  'apps/api/test/fixtures/user-group-policy-state.ts',
  'apps/api/test/fixtures/access.ts',
  'apps/api/test/integration/dialog-transfer.spec.ts',
  'apps/api/test/integration/channel-consent.spec.ts',
  'apps/api/src/app.module.ts',
  'apps/api/dist/app.module.js',
  '.cache/messagebox-v4/MB4-020/runtime-fixture.json',
  '.cache/messagebox-v4/MB4-020/generated-batch-036_001.json',
  '.cache/messagebox-v4/MB4-020/migration-verification-036_001.json',
];
export async function transferPins(): Promise<Readonly<Record<string, string>>> {
  const receipt = z
    .object({
      pins: z.array(z.object({ path: z.string() })),
      readPins: z.array(z.object({ path: z.string() })),
    })
    .parse(JSON.parse(await readFile(new URL('source-C2-receipt.json', evidence), 'utf8')));
  const relevant = [...receipt.pins, ...receipt.readPins];
  const files = new Set([...relevant.map((pin) => pin.path), ...extras]);
  for (const pin of relevant) {
    if (pin.path.startsWith('apps/api/src/') && !pin.path.endsWith('.spec.ts'))
      files.add(pin.path.replace('/src/', '/dist/').replace(/\.ts$/, '.js'));
    if (pin.path.startsWith('packages/contracts/src/'))
      files.add(pin.path.replace('/src/', '/dist/').replace(/\.ts$/, '.js'));
  }
  const pins: Record<string, string> = {};
  for (const file of [...files].sort())
    pins[file] = createHash('sha256')
      .update(await readFile(new URL(file, root)))
      .digest('hex');
  return Object.freeze(pins);
}
export async function recordTransferClosure(
  before: Readonly<Record<string, string>>,
  observation: unknown,
): Promise<void> {
  const after = await transferPins();
  const drift = Object.keys(before).filter((path) => before[path] !== after[path]);
  const directory = new URL('runtime/', evidence);
  await mkdir(directory, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', directory),
    JSON.stringify({ before, after, drift, observation }, null, 2) + '\n',
    { flag: 'wx' },
  );
  if (drift.length !== 0) throw new Error('Transfer actual source/build closure drift');
}
