import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { expect } from 'vitest';
import { historyPins } from './history-closure.js';
const root = new URL('../../../../', import.meta.url);
const directory = new URL(
  '.cache/messagebox-v4/MB4-039/continuation-20261113-here/provider-native-runtime/',
  root,
);
const names = [
  'fixtures/provider-receipt-native-child.mjs',
  'fixtures/provider-receipt-native-client.ts',
  'fixtures/provider-receipt-native-hooks.mjs',
  'fixtures/provider-receipt-native-races.mjs',
  'fixtures/provider-receipt-native-holder.mjs',
  'fixtures/provider-receipt-native-witness.ts',
  'fixtures/provider-receipt-race-support.ts',
  'fixtures/provider-receipt-fixture.ts',
  'fixtures/provider-receipt-seed.ts',
  'fixtures/provider-receipt-wire.ts',
  'fixtures/provider-receipt-raw.ts',
  'fixtures/provider-receipt-effects.ts',
  'fixtures/provider-receipt-boundary.ts',
  'fixtures/provider-receipt-storage-support.ts',
  'fixtures/provider-receipt-closure.ts',
  'integration/provider-receipt-races.spec.ts',
  'integration/provider-receipt-faults.spec.ts',
  'integration/provider-receipt-state.spec.ts',
  'integration/provider-receipt-boundary.spec.ts',
  'integration/provider-receipt-projection.spec.ts',
  'integration/provider-receipt-projection-focused.spec.ts',
  'integration/provider-receipt-auth.spec.ts',
  'integration/provider-receipt-raw.spec.ts',
  'integration/provider-receipt-late-error.spec.ts',
];
export async function providerPins(): Promise<Readonly<Record<string, string>>> {
  const pins = { ...(await historyPins()) };
  for (const name of names) {
    const path = 'apps/api/test/' + name;
    pins[path] = createHash('sha256')
      .update(await readFile(new URL(path, root)))
      .digest('hex');
  }
  return pins;
}
export async function providerEvidence(value: unknown): Promise<void> {
  await mkdir(directory, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', directory),
    JSON.stringify(value, null, 2) + '\n',
    { flag: 'wx' },
  );
}
export async function providerClosure(
  before: Readonly<Record<string, string>>,
  observation: unknown,
): Promise<void> {
  const after = await providerPins();
  const drift = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (path) => before[path] !== after[path],
  );
  await providerEvidence({ before, after, drift, observation });
  expect(drift).toEqual([]);
}
