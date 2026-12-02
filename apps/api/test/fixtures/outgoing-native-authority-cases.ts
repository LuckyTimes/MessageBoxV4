import { expect, it } from 'vitest';
import { z } from 'zod';
import { MessageBoxAccountGroupPolicyResponse } from '@app/contracts';
import type { OutgoingCase, OutgoingCaseGetter } from './outgoing-native-case.js';

async function acceptBaseline(c: OutgoingCase) {
  const accepted = await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  return accepted;
}
async function accountGroups(c: OutgoingCase, ids: readonly string[]): Promise<void> {
  const actor = c.f.principals.admin,
    path = 'accounts/' + c.request.account_id;
  const before = MessageBoxAccountGroupPolicyResponse.parse(
    await (await c.f.client.get(actor, path + '/group-policy')).json(),
  );
  const replace = async (groupIds: readonly string[]): Promise<void> => {
    const current = MessageBoxAccountGroupPolicyResponse.parse(
      await (await c.f.client.get(actor, path + '/group-policy')).json(),
    );
    const response = await c.track(
      fetch(c.f.client.base + '/api/v1/' + path + '/groups', {
        method: 'PUT',
        headers: c.f.client.headers(actor),
        signal: AbortSignal.timeout(4000),
        body: JSON.stringify({
          groupIds,
          expectedAccessConfigVersion: current.accessConfigVersion,
        }),
      }),
    );
    expect(response.status).toBe(200);
  };
  c.restores.push(() => replace(before.groupIds));
  await replace(ids);
}
async function transfer(c: OutgoingCase): Promise<void> {
  expect((await c.f.transfer(c.actor, c.request, z.uuid().parse(c.actor.groupIds[1]))).status).toBe(
    200,
  );
}
function registerAccessChanges(current: OutgoingCaseGetter): void {
  it('AUTHORITY-017 replay after actual close uses historical ACL without new owner', async () => {
    const c = current(),
      first = await acceptBaseline(c);
    expect((await c.f.session(c.actor, c.request.subject_id, 'close')).status).toBe(200);
    await c.baseline();
    expect(await c.accepted(await c.send())).toEqual(first);
    await c.unchanged();
  });
  it('AUTHORITY-018 replay after transfer keeps old request versions without new consent', async () => {
    const c = current();
    await c.groups(c.actor.groupIds);
    const first = await acceptBaseline(c);
    await transfer(c);
    const state = await c.f.current(c.actor, c.request.subject_id);
    expect(state.subject_version).toBeGreaterThan(c.request.expected_version);
    expect(state.responsibility?.state).not.toBe('active');
    await c.baseline();
    expect(await c.accepted(await c.send())).toEqual(first);
    await c.unchanged();
  });
}
function registerRevocations(current: OutgoingCaseGetter): void {
  it('AUTHORITY-019 current group revoke denies replay without outcome leakage', async () => {
    const c = current();
    await acceptBaseline(c);
    await c.groups([]);
    await c.denied(await c.send(), 404);
    await c.unchanged();
  });
  it('AUTHORITY-020 current subject readable but historical session group revoked denies replay', async () => {
    const c = current();
    await c.groups(c.actor.groupIds);
    await accountGroups(c, c.actor.groupIds);
    await acceptBaseline(c);
    await transfer(c);
    await c.groups([z.uuid().parse(c.actor.groupIds[1])]);
    expect((await c.f.current(c.actor, c.request.subject_id)).subject_id).toBe(
      c.request.subject_id,
    );
    await c.baseline();
    await c.denied(await c.send(), 404);
    await c.unchanged();
  });
}
function registerResourceChanges(current: OutgoingCaseGetter): void {
  it('AUTHORITY-022 detached route denies replay and does not recreate message', async () => {
    const c = current();
    await acceptBaseline(c);
    const other = await c.f.seed.subject(c.actor);
    c.restores.push(() =>
      c.f.state.moveRoute(c.actor.tenantId, c.request.conversation_id, c.request.subject_id),
    );
    await c.f.state.moveRoute(c.actor.tenantId, c.request.conversation_id, other.id);
    await c.denied(await c.send(), 404);
    await c.unchanged();
  });
  it('AUTHORITY-023 current cutoff hides old accepted outcome', async () => {
    const c = current();
    await acceptBaseline(c);
    const prior = await c.f.state.admin.query(
      'SELECT accept_messages_after::text AS cutoff FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
      [c.actor.tenantId, c.request.account_id],
    );
    const cutoff = z.object({ cutoff: z.string() }).parse(prior.rows[0]).cutoff;
    c.restores.push(() => c.f.state.cutoff(c.actor.tenantId, c.request.account_id, cutoff));
    await c.f.state.cutoff(c.actor.tenantId, c.request.account_id, '2099-01-01T00:00:00Z');
    await c.denied(await c.send(), 404);
    await c.unchanged();
  });
  it('AUTHORITY-024 archived subject denies replay without resurrection', async () => {
    const c = current();
    await acceptBaseline(c);
    c.restores.push(() => c.f.state.archive(c.actor.tenantId, c.request.subject_id, false));
    await c.f.state.archive(c.actor.tenantId, c.request.subject_id, true);
    await c.denied(await c.send(), 404);
    await c.unchanged();
  });
}
function registerProducerReplay(current: OutgoingCaseGetter): void {
  it.each([
    { id: 'AUTHORITY-025', mode: 'error' },
    { id: 'AUTHORITY-026', mode: 'known' },
  ] as const)('$id replay never revalidates mutable payload producer', async (row) => {
    const c = current(),
      first = await acceptBaseline(c);
    await c.f.client.control({
      type: 'payload',
      mode: row.mode,
      maximum: 0,
      subjectId: c.request.subject_id,
    });
    const offset = c.f.client.events.length;
    expect(await c.accepted(await c.send())).toEqual(first);
    await c.unchanged();
    expect(c.f.client.events.slice(offset).filter((e) => e.type === 'payload')).toEqual([]);
  });
}
function registerOutcomes(current: OutgoingCaseGetter): void {
  it.each([
    { id: 'AUTHORITY-027', status: 'failed' },
    { id: 'AUTHORITY-028', status: 'unknown' },
    { id: 'AUTHORITY-031', status: 'sending' },
    { id: 'AUTHORITY-032', status: 'accepted' },
    { id: 'AUTHORITY-033', status: 'delivered' },
  ] as const)('$id projects current labelled future state without enqueue', async (row) => {
    const c = current(),
      first = await acceptBaseline(c);
    await c.f.state.outcome(c.scope, first, row.status);
    expect(await c.accepted(await c.send())).toEqual({ ...first, status: row.status });
    await c.unchanged();
    expect((await c.stored()).status).toBe(row.status);
  });
}
function registerAttemptOutcomes(current: OutgoingCaseGetter): void {
  it('AUTHORITY-029 initial attempt stays stable while labelled current attempt changes', async () => {
    const c = current(),
      first = await acceptBaseline(c);
    const next = await c.f.state.nextAttempt(c.scope, first);
    await c.baseline();
    expect(next).not.toBe(first.initial_attempt_id);
    expect(await c.accepted(await c.send())).toEqual({
      ...first,
      current_attempt_id: next,
      status: 'sending',
    });
    await c.unchanged();
    expect(await c.stored()).toMatchObject({
      initialAttemptId: first.initial_attempt_id,
      currentAttemptId: next,
    });
  });
  it('AUTHORITY-030 native restart reuses genuine principal and durable accepted intent', async () => {
    const c = current(),
      first = await acceptBaseline(c),
      allocations = c.f.seed.hashes.size;
    await c.f.restart();
    expect(c.f.seed.hashes.size).toBe(allocations);
    expect(await c.accepted(await c.send())).toEqual(first);
    await c.unchanged();
    expect(c.f.client.exits.at(-1)).toMatchObject({ code: 0, forced: false });
  });
  it('AUTHORITY-034 labelled purge-equivalent missing message keeps ledger and denies replay', async () => {
    const c = current(),
      first = await acceptBaseline(c);
    await c.f.state.missingMessage(c.scope, first);
    await c.baseline();
    expect(c.before['dialog_commands']).toBe('2');
    expect(c.before['messages']).toBe('0');
    await c.denied(await c.send(), 404);
    await c.unchanged();
  });
}
export function registerOutgoingAuthorityCases(current: OutgoingCaseGetter): void {
  registerAccessChanges(current);
  registerRevocations(current);
  registerResourceChanges(current);
  registerProducerReplay(current);
  registerOutcomes(current);
  registerAttemptOutcomes(current);
}
