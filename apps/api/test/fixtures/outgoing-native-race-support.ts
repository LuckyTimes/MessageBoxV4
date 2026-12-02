import {
  normalizeLocks,
  type EncodedLock,
} from '../../src/platform/database/advisory-lock.adapter.js';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { expect } from 'vitest';
import { z } from 'zod';
import {
  MessageBoxSessionCommandResponse,
  MessageBoxTransferResponse,
  MessageBoxUserGroupPolicyResponse,
} from '@app/contracts';
import type { OutgoingCase } from './outgoing-native-case.js';
import type { OutgoingArm, OutgoingNativeEvent } from './outgoing-native-client.js';

export type RaceOperation = 'takeover' | 'close' | 'transfer' | 'policy' | 'account';
export async function arm(
  c: OutgoingCase,
  operation: OutgoingArm['operation'],
  stage: OutgoingArm['stage'] = 'authorized',
): Promise<number> {
  const offset = c.f.client.events.length;
  await c.f.client.control({
    type: 'arm',
    action: 'pause',
    operation,
    stage,
    tenantId: c.actor.tenantId,
    subjectId: c.request.subject_id,
    accountId: c.request.account_id,
  });
  return offset;
}
function expectedLocks(c: OutgoingCase): readonly EncodedLock[] {
  const tenantId = c.actor.tenantId;
  return normalizeLocks(
    [
      { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId,
        resourceId: c.request.account_id,
        mode: 'shared',
      },
      {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId,
        resourceId: c.request.subject_id,
        mode: 'exclusive',
      },
    ],
    tenantId,
  );
}
async function heldKey(
  c: OutgoingCase,
  pid: number,
  denial: OutgoingNativeEvent,
  key: EncodedLock,
) {
  const result = await c.f.state.admin.query(
    "SELECT pid,mode,granted,classid::text AS classid,objid::text AS objid,objsubid FROM pg_locks WHERE locktype='advisory' AND objsubid=2 AND pid=$1 AND classid=$2::oid AND objid=($3::bigint & 4294967295)::oid AND granted",
    [pid, key.first, key.second],
  );
  const owners = z
    .array(
      z.strictObject({
        pid: z.int(),
        mode: z.enum(['ShareLock', 'ExclusiveLock']),
        granted: z.literal(true),
        classid: z.string(),
        objid: z.string(),
        objsubid: z.literal(2),
      }),
    )
    .parse(result.rows);
  for (const owner of owners) {
    expect(owner.classid).toBe(String(key.first >>> 0));
    expect(owner.objid).toBe(String(key.second >>> 0));
    expect(owner.pid).toBe(pid);
    expect(denial.acquired).toBe(false);
    expect(typeof denial.shared).toBe('boolean');
    if (denial.shared) expect(owner.mode).toBe('ExclusiveLock');
    else expect(['ShareLock', 'ExclusiveLock']).toContain(owner.mode);
  }
  return owners;
}
export async function witness(
  c: OutgoingCase,
  holder: OutgoingNativeEvent,
  offset: number,
): Promise<void> {
  const pid = z.int().positive().parse(holder.pid),
    deadline = performance.now() + 600,
    expected = expectedLocks(c);
  while (performance.now() < deadline) {
    const denials = c.f.client.events
      .slice(offset)
      .filter((e) => e.type === 'attempt' && e.acquired === false && e.pid !== pid);
    for (const denial of denials) {
      const key = expected.find((k) => k.first === denial.first && k.second === denial.second);
      if (!key) continue;
      const owners = await heldKey(c, pid, denial, key);
      if (owners.length === 0) continue;
      expect(denial.pid).not.toBe(pid);
      await recordOutgoingEvidence(c, {
        holderPid: pid,
        expected: key,
        deniedPid: denial.pid,
        first: denial.first,
        second: denial.second,
        shared: denial.shared,
        acquired: false,
        owners,
      });
      return;
    }
    await delay(5);
  }
  throw new Error(
    'No actual false pg_try for selected production-encoded two-int key and conflicting holder',
  );
}
export async function recordOutgoingEvidence(c: OutgoingCase, value: unknown): Promise<void> {
  const path = new URL('../../../../.cache/messagebox-v4/MB4-040/native-witness/', import.meta.url);
  await mkdir(path, { recursive: true });
  await writeFile(
    new URL(randomUUID() + '.json', path),
    JSON.stringify({ caseId: c.caseId, witness: value }) + '\n',
    { flag: 'wx' },
  );
}
export async function prepareMutation(
  c: OutgoingCase,
  kind: RaceOperation,
): Promise<() => Promise<Response | undefined>> {
  if (kind === 'policy') return policyMutation(c);
  if (kind === 'account') return accountMutation(c);
  if (kind === 'transfer') await c.groups(c.actor.groupIds);
  const request = c.request;
  const body = {
    idempotency_key: randomUUID(),
    expected_version: request.expected_version,
    expected_assignment_version: request.expected_assignment_version,
    dialog_generation: request.dialog_generation,
  };
  if (kind === 'transfer')
    return () =>
      c.track(
        c.f.client.post(c.actor, 'subjects/' + request.subject_id + '/transfers', {
          ...body,
          target_group_id: z.uuid().parse(c.actor.groupIds[1]),
        }),
      );
  const actor = kind === 'takeover' ? c.f.principals.operator : c.actor;
  return () =>
    c.track(
      c.f.client.post(actor, 'subjects/' + request.subject_id + '/session-commands', {
        ...body,
        action: kind,
        session_id: request.session_id,
      }),
    );
}
async function policyMutation(c: OutgoingCase): Promise<() => Promise<Response>> {
  const before = await c.policyState(),
    admin = c.f.principals.admin,
    actor = c.actor;
  c.restores.push(async () => {
    expect((await c.f.groups(admin, actor.actorId, before.groupIds)).status).toBe(200);
  });
  return () =>
    c.track(
      fetch(c.f.client.base + '/api/v1/memberships/' + actor.actorId + '/groups', {
        method: 'PUT',
        headers: c.f.client.headers(admin),
        signal: AbortSignal.timeout(4000),
        body: JSON.stringify({
          groupIds: [],
          expectedIdentityConfigVersion: before.identityConfigVersion,
          expectedAccessConfigVersion: before.accessConfigVersion,
        }),
      }),
    );
}
async function accountMutation(c: OutgoingCase): Promise<() => Promise<undefined>> {
  const admin = c.f.principals.admin,
    accountId = c.request.account_id;
  const row: unknown = (
    await c.f.state.admin.query(
      'SELECT native_connected AS value,enabled FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
      [admin.tenantId, accountId],
    )
  ).rows[0];
  const previous = z.object({ value: z.boolean(), enabled: z.literal(true) }).parse(row).value;
  const command = {
    type: 'account-enabled' as const,
    actorId: admin.actorId,
    tenantId: admin.tenantId,
    cookie: admin.cookie,
    csrf: admin.csrf,
    accountId,
  };
  c.restores.push(async () => {
    await c.f.client.control({ ...command, enabled: true });
    await c.f.state.setting({
      kind: 'account-connected',
      tenantId: admin.tenantId,
      id: accountId,
      value: previous,
    });
  });
  return async () => {
    await c.track(c.f.client.control({ ...command, enabled: false }));
    return undefined;
  };
}
export async function verifyMutation(
  c: OutgoingCase,
  kind: RaceOperation,
  result: Response | undefined,
): Promise<void> {
  if (kind === 'account') {
    expect(c.f.client.events.filter((e) => e.type === 'account-state').at(-1)).toMatchObject({
      accountId: c.request.account_id,
      changed: true,
      enabled: false,
      nativeConnected: null,
    });
    return;
  }
  if (!result) throw new Error('Owning HTTP response absent');
  expect(result.status).toBe(200);
  const body: unknown = await result.json();
  if (kind === 'policy') {
    expect(MessageBoxUserGroupPolicyResponse.parse(body).groupIds).toEqual([]);
    return;
  }
  if (kind === 'transfer') {
    const checked = MessageBoxTransferResponse.parse(body);
    expect(checked.status).not.toBe('access_revoked');
    if (checked.status === 'access_revoked')
      throw new Error('Transfer fixture unexpectedly lost all access');
    expect(checked.current.current_group_id).toBe(c.actor.groupIds[1]);
    return;
  }
  const current = MessageBoxSessionCommandResponse.parse(body).current;
  if (kind === 'close') expect(current.responsibility?.state).not.toBe('active');
  else
    expect(current.responsibility).toMatchObject({
      state: 'active',
      owner_user_id: c.f.principals.operator.actorId,
    });
}
export async function outgoingCount(c: OutgoingCase, delta: number): Promise<void> {
  const counts = await c.f.state.counts(c.scope);
  for (const name of ['messages', 'outgoing_outbox', 'send_attempts'])
    expect(Number(counts[name])).toBe(Number(c.before[name]) + delta);
  const result = await c.f.state.admin.query(
    "SELECT (SELECT count(*)::int FROM messaging.dialog_commands WHERE tenant_id=$1 AND subject_id=$2 AND actor_user_id=$3 AND client_key=$4 AND operation='send') AS commands,(SELECT count(*)::int FROM messaging.change_intents WHERE tenant_id=$1 AND subject_id=$2 AND reason='message:queued') AS intents",
    [c.actor.tenantId, c.request.subject_id, c.actor.actorId, c.request.idempotency_key],
  );
  expect(z.strictObject({ commands: z.int(), intents: z.int() }).parse(result.rows[0])).toEqual({
    commands: delta,
    intents: delta,
  });
}
