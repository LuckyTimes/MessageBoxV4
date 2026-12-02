import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { expect } from 'vitest';
import { z } from 'zod';
import { MessageBoxApiError, MessageBoxUserGroupPolicyResponse } from '@app/contracts';
import type { TransferHttpFixture } from './transfer-http.js';
import type { PolicyScenario } from './user-group-policy.js';
import type { SessionSubject } from './session-state.js';
export async function raceError(response: Response, code: string): Promise<void> {
  const body = MessageBoxApiError.parse(await response.json());
  expect(response.status).toBe(code === 'RESOURCE_UNAVAILABLE' ? 404 : 409);
  expect(body.error.code).toBe(code);
}
export async function heldTransfer(f: TransferHttpFixture, count: number): Promise<number> {
  await f.http.marker('paused', count);
  return z
    .int()
    .positive()
    .parse(f.http.events.filter((e) => e.stage === 'actual-held-backend').at(-1)?.pid);
}
export async function witnessTransferDenied(f: TransferHttpFixture, holder: number): Promise<void> {
  const deadline = performance.now() + 750;
  while (performance.now() < deadline) {
    for (const event of f.http.events.filter(
      (e) => e.stage === 'actual-pg-try-denied' && e.holderPid === holder,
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
export async function releaseTransfer(
  f: TransferHttpFixture,
  pending: readonly Promise<unknown>[],
): Promise<void> {
  await f.http.release();
  await Promise.allSettled(pending);
}
export async function revokeTransferGroups(
  f: TransferHttpFixture,
  admin: PolicyScenario,
): Promise<Response> {
  const current = MessageBoxUserGroupPolicyResponse.parse(await (await f.http.get(admin)).json());
  return f.http.put(admin, 'groups', {
    expectedIdentityConfigVersion: current.identityConfigVersion,
    expectedAccessConfigVersion: current.accessConfigVersion,
    groupIds: [],
  });
}
export function sessionRaceCommand(
  f: TransferHttpFixture,
  s: PolicyScenario,
  input: Readonly<{ subject: SessionSubject; action: 'start' | 'close' }>,
): Promise<Response> {
  const { subject, action } = input;
  return f.http.request(s, {
    method: 'POST',
    path: 'subjects/' + subject.id + '/session-commands',
    body: {
      action,
      idempotency_key: randomUUID(),
      expected_version: 0,
      expected_assignment_version: 0,
      dialog_generation: 7,
      group_id: subject.groupId,
    },
  });
}
