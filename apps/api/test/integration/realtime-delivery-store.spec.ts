import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { beforeAll, expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import type { RealtimeDeliveryStore } from '../../src/modules/messaging/domain/realtime.js';
import type { PostgresRealtimeDeliveryStore } from '../../src/modules/realtime/infrastructure/delivery-store.adapter.js';

const outcomes = {
  ackAndContention: { winners: 1, busy: 1, publishAttempts: 1, receipts: 1 },
  boundedRetry: {
    delaysMs: [250, 500, 1000, 2000, 4000, 8000, 8000],
    stableKey: true,
    reset: true,
    receipts: 1,
  },
  stopBeforeIo: { attempts: 1, acceptedKeys: 1, stableKey: true, staleDenied: 2, receipts: 1 },
  stopAfterAck: { attempts: 2, acceptedKeys: 1, stableKey: true, staleDenied: 2, receipts: 1 },
  rejectedReceiptCommit: { brokerAccepted: 1, rolledBackBoth: true, retryReceipts: 1 },
  revokedAfterAck: { accepted: 1, retired: true, staleReceipts: 0 },
  tenantIsolation: { deniedClaims: 2, emptyUnscopedReads: 2, emptyForeignReads: 1, noDelete: true },
} as const;

const profile = z.enum(['scope', 'retry', 'recovery']).parse(process.env['MB4_053_REALTIME_SUITE']);
const profiles = {
  scope: ['ackAndContention', 'revokedAfterAck', 'tenantIsolation'],
  retry: ['boundedRetry'],
  recovery: ['stopBeforeIo', 'stopAfterAck', 'rejectedReceiptCommit'],
} satisfies Record<typeof profile, readonly (keyof typeof outcomes)[]>;

const root = new URL('../../../../', import.meta.url);
const fixture = new URL(
  '.cache/messagebox-v4/MB4-053/current-052-realtime-store-b-20261130/fixture.mjs',
  root,
);
const result = z.object({ cases: z.record(z.string(), z.record(z.string(), z.unknown())) });
const childOutput = z.object({ stdout: z.string(), stderr: z.string() });
let cases: z.infer<typeof result>['cases'];

beforeAll(async () => {
  expectTypeOf<PostgresRealtimeDeliveryStore>().toExtend<RealtimeDeliveryStore>();
  const child = await promisify(execFile)(process.execPath, [fileURLToPath(fixture), profile], {
    cwd: fileURLToPath(root),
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
  const last = child.stdout.trimEnd().split('\n').at(-1) ?? 'null';
  cases = result.parse(JSON.parse(last)).cases;
  expect(Object.keys(cases).sort()).toEqual(profiles[profile].toSorted());
  process.stdout.write(child.stdout);
}, 115_000);

it.each(profiles[profile])('verifies %s via an owning grant on PostgreSQL', (name) => {
  expect(cases[name]).toEqual(outcomes[name]);
});
