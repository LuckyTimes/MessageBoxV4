import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { beforeAll, expect, it } from 'vitest';
import { z } from 'zod';

const fixture = new URL(
  '../../../../.cache/messagebox-v4/MB4-053/delivery-worker-grant-lifecycle-20261128/worker-fixture.mjs',
  import.meta.url,
);
const execute = promisify(execFile);
const childOutput = z.object({ stdout: z.string(), stderr: z.string() });
const evidence = z.object({ cases: z.record(z.string(), z.record(z.string(), z.unknown())) });

const outcomes = {
  admission: { admitted: 2, forbidden: 2, oneConsumer: true, stableRefresh: true, safeShape: true },
  replacement: { replaced: 1, othersIntact: 2, failedAdmissionRetired: true, exactlyOnce: true },
  ownerScope: {
    liveScope: true,
    forgedAndClosedDenied: 2,
    foreignEvents: 0,
    published: 1,
    receipt: 1,
  },
  revoked: { logoutRetired: 1, aclRetired: 1, futurePublications: 0 },
  staleObservation: { observations: 1, publications: 0, receipts: 0, retired: 1 },
  publicationFences: { beforePublish: 0, afterAck: 1, staleReceipts: 0 },
  shutdown: { retired: 2, exactlyOnce: true },
  expiry: { deadlineMs: 1000, timerRetired: 1, slotReused: true },
  defaultOff: { disabledRoutes: 3, admitted: 0 },
} as const;
let cases: z.infer<typeof evidence>['cases'];

beforeAll(async () => {
  const child = await execute(process.execPath, [fileURLToPath(fixture)], {
    cwd: fileURLToPath(new URL('../../../../', import.meta.url)),
    timeout: 111_000,
    maxBuffer: 1024 * 1024,
    encoding: 'utf8',
  }).catch((error: unknown) => {
    const output = childOutput.safeParse(error);
    if (output.success) {
      process.stdout.write(output.data.stdout);
      process.stderr.write(output.data.stderr);
    }
    throw error;
  });
  process.stdout.write(child.stdout);
  const last = child.stdout.trimEnd().split('\n').at(-1) ?? 'null';
  cases = evidence.parse(JSON.parse(last)).cases;
  expect(Object.keys(cases).sort()).toEqual(Object.keys(outcomes).sort());
}, 115_000);

it.each(Object.entries(outcomes))('verifies %s with AppModule and PostgreSQL', (name, expected) => {
  expect(cases[name]).toEqual(expected);
});
