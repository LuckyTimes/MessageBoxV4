import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import {
  openOutgoingNativeFixture,
  type OutgoingNativeFixture,
} from './outgoing-native-fixture.js';

const root = new URL('../../../../', import.meta.url);
const output = '.cache/messagebox-v4/MB4-047/whole-task-20261116/';
const expectedReceipt = '3f2c19fc6f0b9583d73c1346dfef20c5206f959909b3c6f09dd185fd80a6ca47';
const sha = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');
async function collectPins(): Promise<Readonly<Record<string, string>>> {
  const before = z
    .record(z.string(), z.string())
    .parse(
      JSON.parse(await readFile(new URL(output + 'runtime-inputs-before-003.json', root), 'utf8')),
    );
  const pins: Record<string, string> = {};
  for (const [supplied, hash] of Object.entries(before)) {
    const path = supplied.replace(/^prog\//u, '');
    if (
      path.includes('..') ||
      !/^(apps\/api\/(dist|test\/fixtures)\/|packages\/contracts\/dist\/|\.cache\/messagebox-v4\/MB4-047\/whole-task-20261116\/admission.mjs$)/u.test(
        path,
      )
    )
      throw new Error('Invalid outbox runtime pin path');
    pins[path] = sha(await readFile(new URL(path, root)));
    if (pins[path] !== hash) throw new Error('Outbox compiled runtime drift: ' + path);
  }
  for (const path of [
    '.cache/messagebox-v4/MB4-020/runtime-fixture.json',
    '.cache/messagebox-v4/MB4-020/generated-batch-047_001.json',
    '.cache/messagebox-v4/MB4-020/migration-verification-047_001.json',
    'apps/api/test/fixtures/outbound-outbox-child.mjs',
    'apps/api/test/fixtures/outbound-outbox-fixture.ts',
    'apps/api/test/integration/outbound-outbox.spec.ts',
  ])
    pins[path] = sha(await readFile(new URL(path, root)));
  if (pins['.cache/messagebox-v4/MB4-020/generated-batch-047_001.json'] !== expectedReceipt)
    throw new Error('Outbox exact047 migration receipt mismatch');
  return Object.freeze(pins);
}
export function openOutboundOutboxFixture(): Promise<OutgoingNativeFixture> {
  return openOutgoingNativeFixture(
    new URL('./outbound-outbox-child.mjs', import.meta.url),
    collectPins,
  );
}
