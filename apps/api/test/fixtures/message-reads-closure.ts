import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { expect } from 'vitest';
import { historyPins } from './history-closure.js';
const root = new URL('../../../../', import.meta.url);
const directory = new URL('.cache/messagebox-v4/MB4-039/continuation-20261113-here/runtime/', root);
const extras = [
  'message-reads-fixture.ts',
  'message-reads-sql.ts',
  'message-reads-list.ts',
  'message-reads-list-race-support.ts',
  'message-reads-native-client.ts',
  'message-reads-native-child.mjs',
  'message-reads-native-hooks.mjs',
  'message-reads-closure.ts',
  'message-reads-http-support.ts',
  'message-reads-race-support.ts',
];
export async function readPins(): Promise<Readonly<Record<string, string>>> {
  const pins = { ...(await historyPins()) };
  for (const name of extras) {
    const path = 'apps/api/test/fixtures/' + name;
    pins[path] = createHash('sha256')
      .update(await readFile(new URL(path, root)))
      .digest('hex');
  }
  for (const name of [
    'message-reads.spec.ts',
    'message-reads-list.spec.ts',
    'message-reads-list-races.spec.ts',
    'dialog-list-snapshot-coherence.spec.ts',
    'message-reads-owner-receipt.spec.ts',
    'message-reads-http.spec.ts',
    'message-reads-http-foreign.spec.ts',
    'message-reads-races.spec.ts',
    'message-reads-fault.spec.ts',
  ]) {
    const path = 'apps/api/test/integration/' + name;
    pins[path] = createHash('sha256')
      .update(await readFile(new URL(path, root)))
      .digest('hex');
  }
  return pins;
}
export async function readEvidence(value: unknown): Promise<void> {
  await mkdir(directory, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', directory),
    JSON.stringify(value, null, 2) + '\n',
    { flag: 'wx' },
  );
}
export async function readClosure(
  before: Readonly<Record<string, string>>,
  observation: unknown,
): Promise<void> {
  const after = await readPins();
  const drift = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (path) => before[path] !== after[path],
  );
  await readEvidence({ before, after, drift, observation });
  expect(drift).toEqual([]);
}
