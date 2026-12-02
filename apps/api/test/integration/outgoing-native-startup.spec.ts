import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { OutgoingNativeClient } from '../fixtures/outgoing-native-client.js';

it('MB4-040-STARTUP-001 actual AppModule startup and clean shutdown', async () => {
  const moduleUrl = new URL('../fixtures/user-policy-runtime-admission.mjs', import.meta.url);
  const imported: unknown = await import(moduleUrl.href);
  const admission = z
    .object({
      admittedPolicyReceipt: z.custom<() => Promise<unknown>>(
        (value) => typeof value === 'function',
      ),
    })
    .parse(imported);
  const receipt = z
    .object({ manifest: z.object({ runtimeUrl: z.string() }) })
    .parse(await admission.admittedPolicyReceipt());
  const client = new OutgoingNativeClient();
  const failures: unknown[] = [];
  let ready = false;
  try {
    await client.start(receipt.manifest.runtimeUrl);
    ready = true;
  } catch (error: unknown) {
    failures.push(error);
  }
  try {
    await client.close();
  } catch (error: unknown) {
    failures.push(error);
  }
  const directory = new URL('../../../../.cache/messagebox-v4/MB4-040/startup/', import.meta.url);
  await mkdir(directory, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', directory),
    JSON.stringify(
      {
        ready,
        events: client.events.filter((event) => event.type === 'fatal'),
        exits: client.exits,
        failures: failures.length,
        bootstrapAllocations: 0,
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  );
  if (failures.length) throw new AggregateError(failures, 'Outgoing startup diagnostic failed');
  expect(ready).toBe(true);
  expect(client.exits).toEqual([{ code: 0, signal: null, forced: false }]);
});
