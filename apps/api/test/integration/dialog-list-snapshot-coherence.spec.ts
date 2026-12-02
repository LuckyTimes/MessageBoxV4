import type { Client } from 'pg';
import { setTimeout as delay } from 'node:timers/promises';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxDialogListResponse } from '@app/contracts';
import { normalizeLocks } from '#platform/database/advisory-lock.adapter';
import { openDatabaseFixture, type DatabaseFixture } from '../fixtures/database.js';
import {
  openDialogListHttpFixture,
  type DialogListHttpFixture,
} from '../fixtures/dialog-list-http.js';

const opened: Pick<DatabaseFixture, 'close'>[] = [];
let fixture: DialogListHttpFixture;
let blocker: DatabaseFixture;
let writer: DatabaseFixture;

beforeAll(async () => {
  fixture = await openDialogListHttpFixture();
  opened.push(fixture);
  blocker = await openDatabaseFixture('generated');
  opened.push(blocker);
  writer = await openDatabaseFixture('generated');
  opened.push(writer);
});
afterAll(async () => {
  await Promise.all(opened.map((item) => item.close()));
});

async function awaitBlockedBackend(
  observer: Client,
  holdingPid: number,
  lockType: 'relation' | 'advisory',
): Promise<number> {
  const deadline = performance.now() + 1500;
  while (performance.now() < deadline) {
    const { rows } = await observer.query<{ pid: number }>(
      'SELECT pid FROM pg_locks WHERE locktype=$2 AND NOT granted AND $1=ANY(pg_blocking_pids(pid))',
      [holdingPid, lockType],
    );
    if (rows[0]) return rows[0].pid;
    await delay(10);
  }
  throw new Error('Expected a blocked ' + lockType + ' lock');
}

type SnapshotChange = Readonly<{
  tenantId: string;
  subjectId: string;
  ownerId: string;
}>;

async function writeSnapshot(client: Client, change: SnapshotChange): Promise<void> {
  const { tenantId, subjectId, ownerId } = change;
  const [key] = normalizeLocks(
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
  );
  if (!key) throw new Error('Missing tenant-authority key');
  await client.query('BEGIN');
  try {
    await client.query('SELECT pg_advisory_xact_lock($1::integer,$2::integer)', [
      key.first,
      key.second,
    ]);
    await client.query(
      "UPDATE messaging.subjects SET display_name='New snapshot' WHERE tenant_id=$1 AND id=$2",
      [tenantId, subjectId],
    );
    await client.query(
      'UPDATE messaging.responsibilities SET owner_user_id=$3 WHERE tenant_id=$1 AND subject_id=$2 AND ended_at IS NULL',
      [tenantId, subjectId, ownerId],
    );
    await client.query(
      "UPDATE messaging.conversations SET kind='channel' WHERE tenant_id=$1 AND subject_id=$2",
      [tenantId, subjectId],
    );
    await client.query('COMMIT');
  } catch (error: unknown) {
    await client.query('ROLLBACK');
    throw error;
  }
}

async function readPage(response: Response) {
  expect(response.status).toBe(200);
  return MessageBoxDialogListResponse.parse(await response.json());
}

it('keeps coherent pre-write and post-write snapshots with an actual T10X serialized atomic writer', async () => {
  const scenario = await fixture.seed('tenant_admin');
  const subjectId = await fixture.contact(scenario);
  const conversationId = await fixture.conversation(scenario, subjectId);
  await fixture.responsibility(scenario, subjectId, true);
  const observer = fixture.http.access.database.admin;
  await observer.query(
    "UPDATE messaging.conversations SET kind='direct' WHERE tenant_id=$1 AND id=$2",
    [scenario.tenantId, conversationId],
  );

  const { rows } = await blocker.admin.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
  const holdingPid = rows[0]?.pid;
  if (!holdingPid) throw new Error('Missing relation holder PID');
  await blocker.admin.query('BEGIN');
  let reading: Promise<Response> | undefined;
  let writing: Promise<void> | undefined;
  try {
    await blocker.admin.query('LOCK TABLE messaging.messages IN ACCESS EXCLUSIVE MODE');
    reading = fixture.list(scenario);
    const listPid = await awaitBlockedBackend(observer, holdingPid, 'relation');
    writing = writeSnapshot(writer.admin, {
      tenantId: scenario.tenantId,
      subjectId,
      ownerId: scenario.actorId,
    });
    await awaitBlockedBackend(observer, listPid, 'advisory');
  } finally {
    await blocker.admin.query('ROLLBACK');
    await Promise.allSettled([reading, writing]);
  }

  const before = await readPage(await reading);
  await writing;
  expect(before.items).toMatchObject([
    {
      id: subjectId,
      display_name: 'HTTP details ' + subjectId,
      responsibility: { owner_user_id: scenario.targetId },
      conversations: [{ kind: 'direct' }],
    },
  ]);
  const current = await readPage(await fixture.list(scenario));
  expect(current.items).toMatchObject([
    {
      id: subjectId,
      display_name: 'New snapshot',
      responsibility: { owner_user_id: scenario.actorId },
      conversations: [{ kind: 'channel' }],
    },
  ]);
});
