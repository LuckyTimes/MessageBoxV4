import { expect } from 'vitest';
import { z } from 'zod';
import { normalizeLocks } from '#platform/database/advisory-lock.adapter';
import type { LockKey } from '#platform/database/transaction-scope';
import type { MessageReadsFixture, ReadCase } from './message-reads-fixture.js';
import type { NativeEvent } from './message-reads-native-client.js';
export interface ReadWitness {
  readonly c: ReadCase;
  readonly rank: 10 | 20 | 30;
  readonly holder: NativeEvent;
  readonly from: number;
  readonly accountId?: string;
}
function encodedKey(f: MessageReadsFixture, input: ReadWitness) {
  const tenantId = f.owner.tenantId;
  const accountId = input.accountId ?? input.c.subject.routes[0]?.accountId;
  if (accountId === undefined) throw new Error('Missing actual account');
  const namespaces = { 10: 'tenant-authority', 20: 'connections-account', 30: 'messaging-subject' };
  const key: LockKey = {
    rank: input.rank,
    namespace: namespaces[input.rank],
    tenantId,
    resourceId: input.rank === 10 ? tenantId : input.rank === 20 ? accountId : input.c.subject.id,
    mode: 'exclusive',
  };
  const authority: LockKey = {
    rank: 10,
    namespace: 'tenant-authority',
    tenantId,
    resourceId: tenantId,
    mode: 'shared',
  };
  const encoded = normalizeLocks([authority, key], tenantId).find(
    (lock) => lock.rank === input.rank,
  );
  if (!encoded) throw new Error('Missing actual lock key');
  return encoded;
}
async function heldLock(f: MessageReadsFixture, input: ReadWitness) {
  const encoded = encodedKey(f, input);
  if (input.holder.pid === undefined) throw new Error('Missing actual holder PID');
  const rows = await f.access.database.admin.query(
    "SELECT pid,mode FROM pg_locks WHERE locktype='advisory' AND granted AND pid=$1 AND classid=$2::oid AND objid=$3::oid AND objsubid=2",
    [input.holder.pid, encoded.first >>> 0, encoded.second >>> 0],
  );
  const grants = z
    .array(z.object({ pid: z.number(), mode: z.enum(['ShareLock', 'ExclusiveLock']) }))
    .parse(rows.rows);
  expect(grants).toHaveLength(1);
  expect(grants[0]?.pid).toBe(input.holder.pid);
  const shared = input.rank === 10 && input.holder.type === 'paused';
  expect(grants[0]?.mode).toBe(shared ? 'ShareLock' : 'ExclusiveLock');
  return { encoded, grants };
}
export async function witness(f: MessageReadsFixture, input: ReadWitness): Promise<void> {
  const { rank, holder, from } = input;
  const { encoded, grants } = await heldLock(f, input);
  const failed = await f.client.wait(
    'attempt',
    (event) =>
      event.acquired === false &&
      event.first === encoded.first &&
      event.second === encoded.second &&
      event.pid !== holder.pid,
    from,
  );
  f.observations.push({ rank, grants, failed });
}
export async function ingest(
  f: MessageReadsFixture,
  c: ReadCase,
  holder: NativeEvent,
): Promise<string> {
  const input: ReadWitness = { c, holder, rank: 30, from: 0 };
  await heldLock(f, input);
  const id = await f.message(c);
  await heldLock(f, input);
  f.observations.push({
    kind: 'finite-own-storage-ingest',
    subjectId: c.subject.id,
    id,
    holderPid: holder.pid,
  });
  return id;
}
export async function revoke(
  f: MessageReadsFixture,
  c: ReadCase,
  holder: NativeEvent,
): Promise<void> {
  const input: ReadWitness = { c, holder, rank: 10, from: 0 };
  await heldLock(f, input);
  const changed = await f.access.database.admin.query(
    'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1 AND id=$2 AND user_id=$3',
    [f.owner.tenantId, f.owner.sessionId, f.owner.actorId],
  );
  expect(changed.rowCount).toBe(1);
  await heldLock(f, input);
  f.observations.push({
    kind: 'finite-own-storage-revoke',
    sessionId: f.owner.sessionId,
    holderPid: holder.pid,
  });
}

export async function changedRoute(f: MessageReadsFixture, c: ReadCase): Promise<void> {
  const route = f.seedState.route(c.subject, 2),
    db = f.access.database.admin;
  const deleted = await db.query(
    'DELETE FROM messaging.conversations WHERE tenant_id=$1 AND subject_id=$2 AND id=$3',
    [f.owner.tenantId, c.subject.id, route.id],
  );
  expect(deleted.rowCount).toBe(1);
  await f.arm(c, 'pause-discovery');
  const from = f.client.events.length,
    read = f.post(c);
  try {
    await f.client.wait('paused', (event) => event.stage === 'discovery-committed', from);
    await db.query(
      'INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7)',
      [
        route.id,
        f.owner.tenantId,
        c.subject.id,
        route.accountId,
        route.id,
        JSON.stringify({
          messenger: route.provider,
          external_peer_id: route.id,
          username: null,
          phone: null,
        }),
        'direct',
      ],
    );
    const holder = await f.hold(c, 'account', route.accountId),
      attempts = f.client.events.length;
    f.client.send({ type: 'release-read' });
    await witness(f, { c, rank: 20, holder, from: attempts, accountId: route.accountId });
    await f.client.request({ type: 'release-writer' }, 'writer-done');
    await f.http.ok(await read, [c.message], 0);
    expect((await f.http.effects(c)).receipts).toBe(1);
  } finally {
    f.release();
  }
}
