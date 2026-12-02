import { randomUUID } from 'node:crypto';
import type { BindingSubject } from './binding-seed.js';
import { MessageBoxSessionCommandResponse, MessageBoxTransferResponse } from '@app/contracts';
import { setTimeout as delay } from 'node:timers/promises';
import { expect } from 'vitest';
import { z } from 'zod';
import { MessageBoxApiError, MessageBoxUserGroupPolicyResponse } from '@app/contracts';
import type { BindingHttpFixture } from './binding-http.js';
import type { PolicyScenario } from './user-group-policy.js';
export async function raceError(response: Response, code: string): Promise<void> {
  const body = MessageBoxApiError.parse(await response.json());
  expect(response.status).toBe(code === 'RESOURCE_UNAVAILABLE' ? 404 : 409);
  expect(body.error.code).toBe(code);
}
export async function heldBinding(f: BindingHttpFixture, count: number): Promise<number> {
  await f.http.marker('paused', count);
  return z
    .int()
    .positive()
    .parse(f.http.events.filter((e) => e.stage === 'actual-held-backend').at(-1)?.pid);
}
export async function witnessBindingDenied(
  f: BindingHttpFixture,
  holder: number,
  startIndex: number,
): Promise<void> {
  const deadline = performance.now() + 750;
  while (performance.now() < deadline) {
    for (const event of f.http.events
      .slice(startIndex)
      .filter(
        (e) =>
          e.stage === 'actual-pg-try-denied' &&
          (e.holderPid === undefined || e.holderPid === holder),
      )) {
      const key = z
        .object({ pid: z.int().positive(), lockFirst: z.int(), lockSecond: z.int() })
        .parse(event);
      const result = await f.access.database.admin.query(
        "SELECT pid,mode,granted FROM pg_locks WHERE locktype='advisory' AND pid=$1 AND classid=$2::oid AND objid=($3::bigint & 4294967295)::oid AND granted",
        [holder, key.lockFirst, key.lockSecond],
      );
      if (result.rows.length === 0) continue;
      const owners = z
        .array(
          z.strictObject({ pid: z.int().positive(), mode: z.string(), granted: z.literal(true) }),
        )
        .min(1)
        .parse(result.rows);
      expect(key.pid).not.toBe(holder);
      f.observations.push({
        caseName: expect.getState().currentTestName,
        kind: 'actual-pg-try-false-with-independent-granted-holder',
        holder,
        denial: key,
        owners,
      });
      return;
    }
    await delay(5);
  }
  throw new Error('No original pg_try false matched an independent exact granted holder key');
}
export async function releaseBinding(
  f: BindingHttpFixture,
  pending: readonly Promise<unknown>[],
): Promise<void> {
  await f.http.release();
  await Promise.allSettled(pending);
}
export async function revokeBindingGroups(
  f: BindingHttpFixture,
  admin: PolicyScenario,
): Promise<Response> {
  const current = MessageBoxUserGroupPolicyResponse.parse(await (await f.http.get(admin)).json());
  return f.http.put(admin, 'groups', {
    expectedIdentityConfigVersion: current.identityConfigVersion,
    expectedAccessConfigVersion: current.accessConfigVersion,
    groupIds: [],
  });
}

export async function pair(
  f: BindingHttpFixture,
  input: Readonly<{
    actor: PolicyScenario;
    source: BindingSubject;
    first: () => Promise<Response>;
    second: () => Promise<Response>;
  }>,
): Promise<readonly [Response, Response]> {
  const next = f.http.events.filter((e) => e.type === 'paused').length + 1;
  await f.http.arm({ ...input.actor, targetId: input.source.id }, 'session-command-pause');
  const first = input.first(),
    pending: Promise<unknown>[] = [first];
  try {
    const holder = await heldBinding(f, next);
    const cursor = f.http.events.length;
    const second = input.second();
    pending.push(second);
    await witnessBindingDenied(f, holder, cursor);
    await f.http.release();
    return [await first, await second] as const;
  } finally {
    await releaseBinding(f, pending);
  }
}

export function competing(
  f: BindingHttpFixture,
  s: PolicyScenario,
  source: BindingSubject,
  action: 'transfer' | 'close',
): Promise<Response> {
  const isTransfer = action === 'transfer';
  return f.http.request(s, {
    method: 'POST',
    path: 'subjects/' + source.id + (isTransfer ? '/transfers' : '/session-commands'),
    body: {
      idempotency_key: randomUUID(),
      expected_version: 0,
      expected_assignment_version: 0,
      dialog_generation: 7,
      ...(isTransfer ? { target_group_id: s.groupIds[1] } : { action: 'close' }),
    },
  });
}

export async function pairedCommand(
  f: BindingHttpFixture,
  action: 'transfer' | 'close',
  bindFirst: boolean,
): Promise<void> {
  const s = await f.seed(),
    source = await f.seedState.subject(s);
  const target = await f.seedState.subject(s, { kind: 'contact' });
  await f.seedState.responsibility(s, source);
  await f.seedState.message(s, source, { attachment: true });
  const bind = () => f.post(s, source, f.payload(source, target));
  const other = () => competing(f, s, source, action);
  const [winner, loser] = await pair(f, {
    actor: s,
    source,
    first: bindFirst ? bind : other,
    second: bindFirst ? other : bind,
  });
  if (bindFirst) await f.bound(winner);
  else {
    expect(winner.status).toBe(200);
    const schema =
      action === 'transfer' ? MessageBoxTransferResponse : MessageBoxSessionCommandResponse;
    schema.parse(await winner.json());
  }
  await raceError(loser, bindFirst ? 'GENERATION_CONFLICT' : 'VERSION_CONFLICT');
  expect(await f.state.rows(s.tenantId, 'messaging.dialog_commands')).toHaveLength(1);
  expect(await f.state.rows(s.tenantId, 'messaging.change_intents')).toHaveLength(
    bindFirst ? 2 : 1,
  );
  expect(await f.state.subject(s.tenantId, source.id)).toMatchObject({ version: 1 });
}
