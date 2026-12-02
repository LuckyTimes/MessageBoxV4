import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { expect } from 'vitest';
import { MessageBoxApiError, MessageBoxUserGroupPolicyResponse } from '@app/contracts';
import type { SessionHttpFixture } from './session-http.js';
import type { PolicyScenario } from './user-group-policy.js';
export function sessionCommand(
  extra: Readonly<Record<string, unknown>> = {},
): Readonly<Record<string, unknown>> {
  return {
    action: 'start',
    idempotency_key: randomUUID(),
    expected_version: 0,
    dialog_generation: 7,
    ...extra,
  };
}
export async function sessionError(
  response: Response,
  status: number,
  code: string,
): Promise<void> {
  expect(response.status).toBe(status);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(code);
}
export async function revokeGroups(
  f: SessionHttpFixture,
  admin: PolicyScenario,
): Promise<Response> {
  const current = MessageBoxUserGroupPolicyResponse.parse(await (await f.http.get(admin)).json());
  return f.http.put(admin, 'groups', {
    expectedIdentityConfigVersion: current.identityConfigVersion,
    expectedAccessConfigVersion: current.accessConfigVersion,
    groupIds: [],
  });
}
export async function heldBackend(f: SessionHttpFixture, pausedCount: number): Promise<number> {
  await f.http.marker('paused', pausedCount);
  const markers = f.http.events.filter(
    (e) => e.type === 'staged' && e.stage === 'actual-held-backend',
  );
  return z.int().positive().parse(markers.at(-1)?.pid);
}
export async function witnessBlocked(f: SessionHttpFixture, holder: number): Promise<void> {
  const owner = z.strictObject({
    pid: z.int().positive(),
    mode: z.string(),
    granted: z.literal(true),
  });
  const deadline = performance.now() + 750;
  while (performance.now() < deadline) {
    const denials = f.http.events.filter(
      (e) => e.stage === 'actual-pg-try-denied' && e.holderPid === holder,
    );
    for (const event of denials) {
      const result = await f.access.database.admin.query(
        "SELECT pid,mode,granted FROM pg_locks WHERE locktype='advisory' AND pid=$1 AND classid=$2::oid AND objid=($3::bigint & 4294967295)::oid AND granted",
        [holder, event.lockFirst, event.lockSecond],
      );
      if (result.rows.length === 0) continue;
      const checked = z.array(owner).min(1).parse(result.rows);
      expect(event.pid).not.toBe(holder);
      f.observations.push({
        kind: 'actual-pg-try-false-with-independent-pg_locks-holder',
        holder,
        denial: event,
        owners: checked,
        meaning: 'Application bounded polling waits; no server blocking-wait claim',
      });
      return;
    }
    await delay(5);
  }
  throw new Error('No actual pg_try denial matched the exact granted holder key');
}
export async function releaseAll(
  f: SessionHttpFixture,
  pending: readonly Promise<unknown>[],
): Promise<void> {
  await f.http.release();
  await Promise.allSettled(pending);
}
