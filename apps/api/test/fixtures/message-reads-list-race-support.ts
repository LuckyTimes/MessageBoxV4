import { expect } from 'vitest';
import { normalizeLocks } from '#platform/database/advisory-lock.adapter';
import { MessageBoxDialogListResponse } from '@app/contracts';
import type { MessageReadsFixture, ReadCase } from './message-reads-fixture.js';
import type { NativeEvent } from './message-reads-native-client.js';
import type { ReadListFixture } from './message-reads-list.js';
export async function heldTenant(
  f: MessageReadsFixture,
  holder: NativeEvent,
  mode: 'ShareLock' | 'ExclusiveLock',
): Promise<{ first: number; second: number }> {
  if (holder.pid === undefined) throw new Error('Missing actual native holder PID');
  const tenantId = f.owner.tenantId;
  const key = normalizeLocks(
    [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId,
        resourceId: tenantId,
        mode: 'exclusive',
      },
    ],
    tenantId,
  )[0];
  if (!key) throw new Error('Missing own authority key');
  const rows = await f.access.database.admin.query(
    "SELECT pid,mode FROM pg_locks WHERE locktype='advisory' AND granted AND pid=$1 AND classid=$2::oid AND objid=$3::oid AND objsubid=2",
    [holder.pid, key.first >>> 0, key.second >>> 0],
  );
  expect(rows.rows).toEqual([{ pid: holder.pid, mode }]);
  return key;
}
export async function tenantWitness(
  f: MessageReadsFixture,
  holder: NativeEvent,
  from: number,
  mode: 'ShareLock' | 'ExclusiveLock',
): Promise<void> {
  const key = await heldTenant(f, holder, mode);
  const failed = await f.client.wait(
    'attempt',
    (x) =>
      x.acquired === false &&
      x.first === key.first &&
      x.second === key.second &&
      x.pid !== holder.pid,
    from,
  );
  f.observations.push({ kind: 'list-T10-contention', holder, mode, failed });
}
export async function listFirst<T>(
  l: ReadListFixture,
  c: ReadCase,
  write: () => Promise<T>,
  query = 'list-' + c.subject.id,
): Promise<{ before: MessageBoxDialogListResponse; write: T }> {
  const f = l.f;
  await f.arm(c, 'pause-list');
  const from = f.client.events.length,
    reading = l.get({ q: query });
  let writing: Promise<T> | undefined;
  try {
    const held = await f.client.wait('paused', () => true, from);
    writing = write();
    await tenantWitness(f, held, from, 'ExclusiveLock');
    f.client.send({ type: 'release-read' });
    const response = await reading;
    expect(response.status).toBe(200);
    return {
      before: MessageBoxDialogListResponse.parse(await response.json()),
      write: await writing,
    };
  } finally {
    f.release();
    await Promise.allSettled(writing ? [reading, writing] : [reading]);
  }
}
export async function mutateHeld(
  l: ReadListFixture,
  c: ReadCase,
  kind: 'cutoff' | 'archive' | 'snapshot',
): Promise<void> {
  const f = l.f,
    held = await f.hold(c, 'authority');
  try {
    await heldTenant(f, held, 'ExclusiveLock');
    if (kind === 'cutoff') await l.cutoff(c, '2030-01-01T00:00:00Z');
    else if (kind === 'archive') await l.archive(c);
    else await atomicSnapshot(l, c);
    await heldTenant(f, held, 'ExclusiveLock');
    f.observations.push({
      kind: 'finite-own-storage-' + kind,
      holder: held,
      subject: c.subject.id,
    });
  } finally {
    await f.client.request({ type: 'release-writer' }, 'writer-done');
  }
}
export async function atomicSnapshot(l: ReadListFixture, c: ReadCase): Promise<void> {
  const f = l.f,
    admin = f.access.database.admin,
    binding = [f.owner.tenantId, c.subject.id];
  await admin.query('BEGIN');
  try {
    await admin.query(
      "UPDATE messaging.subjects SET display_name='New snapshot' WHERE tenant_id=$1 AND id=$2",
      binding,
    );
    await admin.query(
      'UPDATE messaging.responsibilities SET owner_user_id=$3 WHERE tenant_id=$1 AND subject_id=$2 AND ended_at IS NULL',
      [...binding, f.owner.actorId],
    );
    await admin.query(
      "UPDATE messaging.conversations SET kind='channel' WHERE tenant_id=$1 AND subject_id=$2",
      binding,
    );
    await admin.query('COMMIT');
  } catch (error: unknown) {
    await admin.query('ROLLBACK');
    throw error;
  }
}
export async function writerFirst(
  l: ReadListFixture,
  c: ReadCase,
  kind: 'cutoff' | 'archive',
): Promise<MessageBoxDialogListResponse> {
  const f = l.f,
    held = await f.hold(c, 'authority'),
    from = f.client.events.length;
  await heldTenant(f, held, 'ExclusiveLock');
  if (kind === 'cutoff') await l.cutoff(c, '2030-01-01T00:00:00Z');
  else await l.archive(c);
  const reading = l.get({ q: 'list-' + c.subject.id });
  try {
    await tenantWitness(f, held, from, 'ExclusiveLock');
    await f.client.request({ type: 'release-writer' }, 'writer-done');
    const response = await reading;
    expect(response.status).toBe(200);
    return MessageBoxDialogListResponse.parse(await response.json());
  } finally {
    f.release();
    await Promise.allSettled([reading]);
  }
}
