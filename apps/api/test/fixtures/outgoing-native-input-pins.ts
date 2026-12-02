import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { historyPins } from './outgoing-attachment-pins.js';

const ownFiles = [
  'outgoing-native-input-pins.ts',
  'outgoing-attachment-pins.ts',
  'outgoing-attachment-observation.ts',
  'outgoing-attachment-lock-cases.ts',
  'outgoing-attachment-composition.mjs',
  'outgoing-native-payload-control.mjs',
  'outgoing-native-payload-types.ts',
  'outgoing-attachment-fixture.ts',
  'outgoing-native-fixture.ts',
  'outgoing-native-child.mjs',
  'outgoing-native-client.ts',
  'outgoing-native-hooks.mjs',
  'outgoing-native-payload.mjs',
  'outgoing-native-state.ts',
  'outgoing-native-seed.ts',
  'outgoing-native-cleanup.ts',
  'outgoing-native-trace.mjs',
  'outgoing-native-races.mjs',
  'outgoing-native-payload-cases.ts',
  'outgoing-native-idempotency-cases.ts',
  'outgoing-native-case.ts',
  'outgoing-native-authority-cases.ts',
  'outgoing-native-namespace.ts',
  'outgoing-native-race-support.ts',
  'outgoing-native-owning-control.mjs',
];
const specs = ['command', 'authority', 'race', 'fault'];
export async function outgoingNativePins(): Promise<Readonly<Record<string, string>>> {
  const result = { ...(await historyPins()) };
  const paths = ownFiles
    .map((x) => 'fixtures/' + x)
    .concat(specs.map((x) => 'integration/outgoing-native-' + x + '.spec.ts'));
  paths.push('integration/outgoing-attachment-binding.spec.ts');
  for (const path of paths) {
    const relative = 'apps/api/test/' + path;
    result[relative] = createHash('sha256')
      .update(await readFile(new URL('../' + path, import.meta.url)))
      .digest('hex');
  }
  return Object.freeze(result);
}
