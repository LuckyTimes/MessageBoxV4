import { expect } from 'vitest';
import { z } from 'zod';
import { normalizeLocks } from '#platform/database/advisory-lock.adapter';
import type { LockKey } from '#platform/database/transaction-scope';
import type { ProviderReceiptFixture } from './provider-receipt-fixture.js';
import type { ProviderRoute } from './provider-receipt-boundary.js';
import type { ProviderNativeEvent } from './provider-receipt-native-client.js';
export interface ProviderLockWitness {
  readonly route: ProviderRoute;
  readonly rank: 10 | 20 | 40;
  readonly holder: ProviderNativeEvent;
  readonly mode: 'shared' | 'exclusive';
  readonly from: number;
  readonly waitingMode: 'shared' | 'exclusive';
}
function encodedKey(f: ProviderReceiptFixture, input: ProviderLockWitness) {
  const tenantId = f.key.tenantId,
    accountId = f.key.accountId;
  const key: LockKey = {
    rank: input.rank,
    mode: input.mode,
    tenantId,
    namespace: {
      10: 'tenant-authority',
      20: 'connections-account',
      40: 'messaging-provider-read-peer',
    }[input.rank],
    resourceId:
      input.rank === 10
        ? tenantId
        : input.rank === 20
          ? accountId
          : JSON.stringify([accountId, input.route.peer]),
  };
  const encoded = normalizeLocks(
    [
      { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
      key,
    ],
    tenantId,
  ).find((lock) => lock.rank === input.rank);
  if (!encoded) throw Error('Actual native lock reference absent');
  return encoded;
}
export async function providerLockWitness(
  f: ProviderReceiptFixture,
  input: ProviderLockWitness,
): Promise<void> {
  const encoded = encodedKey(f, input);
  if (input.holder.pid === undefined) throw Error('Actual holder PID absent');
  const failed = await f.client.raceEvent(
    'lock-attempt',
    input.from,
    (event) =>
      event.acquired === false &&
      event.shared === (input.waitingMode === 'shared') &&
      event.pid !== input.holder.pid &&
      event.first === encoded.first &&
      event.second === encoded.second,
  );
  const result = await f.access.database.admin.query(
    "SELECT pid,mode FROM pg_locks WHERE locktype='advisory' AND granted AND pid=$1 AND classid=$2::oid AND objid=$3::oid AND objsubid=2",
    [input.holder.pid, encoded.first >>> 0, encoded.second >>> 0],
  );
  const grants = z
    .array(z.object({ pid: z.int(), mode: z.enum(['ShareLock', 'ExclusiveLock']) }))
    .parse(result.rows);
  expect(grants).toEqual([
    { pid: input.holder.pid, mode: input.mode === 'shared' ? 'ShareLock' : 'ExclusiveLock' },
  ]);
  expect(failed.pid).not.toBe(input.holder.pid);
  f.observations.push({ kind: 'native-lock', rank: input.rank, grants, failed });
}
