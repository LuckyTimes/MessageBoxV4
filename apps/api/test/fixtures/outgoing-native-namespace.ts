import { expect, it } from 'vitest';
import { z } from 'zod';
import type { OutgoingCase, OutgoingCaseGetter } from './outgoing-native-case.js';

type Operation = 'session' | 'transfer' | 'consent' | 'binding';
const operations = [
  { id: 'COMMAND-049', operation: 'session', first: 'send' },
  { id: 'COMMAND-050', operation: 'session', first: 'operation' },
  { id: 'COMMAND-051', operation: 'transfer', first: 'send' },
  { id: 'COMMAND-052', operation: 'transfer', first: 'operation' },
  { id: 'COMMAND-053', operation: 'consent', first: 'send' },
  { id: 'COMMAND-054', operation: 'consent', first: 'operation' },
  { id: 'COMMAND-055', operation: 'binding', first: 'send' },
  { id: 'COMMAND-056', operation: 'binding', first: 'operation' },
] as const;
async function prepare(c: OutgoingCase, operation: Operation): Promise<void> {
  if (operation === 'transfer') await c.groups(c.actor.groupIds);
  if (operation !== 'binding') return;
  const subject = await c.f.seed.history.subject(c.actor, { kind: 'conversation' });
  const state = (await c.start(subject.id)).current,
    route = c.f.seed.history.route(subject);
  c.command = {
    ...c.request,
    subject_id: subject.id,
    account_id: route.accountId,
    conversation_id: route.id,
  };
  await c.refresh();
  expect(c.request.expected_version).toBe(state.subject_version);
  await c.baseline();
}
function targetGroup(c: OutgoingCase): string {
  return z.uuid().parse(c.actor.groupIds[1]);
}
async function mutate(c: OutgoingCase, operation: Operation): Promise<Response> {
  const request = c.request,
    state = await c.f.current(c.actor, request.subject_id);
  const body = {
    idempotency_key: request.idempotency_key,
    expected_version: state.subject_version,
    expected_assignment_version: state.assignment_version,
    dialog_generation: state.dialog_generation,
  };
  if (operation === 'session')
    return c.track(
      c.f.client.post(c.actor, 'subjects/' + request.subject_id + '/session-commands', {
        ...body,
        action: 'close',
        session_id: request.session_id,
      }),
    );
  if (operation === 'transfer')
    return c.track(
      c.f.client.post(c.actor, 'subjects/' + request.subject_id + '/transfers', {
        ...body,
        target_group_id: targetGroup(c),
      }),
    );
  if (operation === 'consent')
    return c.track(
      c.f.client.post(c.actor, 'subjects/' + request.subject_id + '/channel-consents', {
        idempotency_key: request.idempotency_key,
        expected_assignment_version: state.assignment_version,
        dialog_generation: state.dialog_generation,
        session_id: request.session_id,
        account_id: request.account_id,
        conversation_id: request.conversation_id,
      }),
    );
  return c.track(
    c.f.client.post(c.actor, 'conversations/' + request.conversation_id + '/bind', {
      idempotency_key: request.idempotency_key,
      account_id: request.account_id,
      source_subject_id: request.subject_id,
      expected_source_version: state.subject_version,
      expected_source_assignment_version: state.assignment_version,
      expected_source_generation: state.dialog_generation,
      target: { kind: 'new', display_name: 'Synthetic namespace contact', phones: [] },
    }),
  );
}
async function ledger(c: OutgoingCase): Promise<Readonly<{ operation: string; kind: string }>> {
  const result = await c.f.state.admin.query(
    "SELECT operation,result->>'kind' AS kind FROM messaging.dialog_commands WHERE tenant_id=$1 AND actor_user_id=$2 AND client_key=$3",
    [c.actor.tenantId, c.actor.actorId, c.request.idempotency_key],
  );
  return z.strictObject({ operation: z.string(), kind: z.string() }).parse(result.rows[0]);
}
async function sendFirst(c: OutgoingCase, operation: Operation): Promise<void> {
  const first = await c.accepted(await c.send());
  await c.added();
  await c.baseline();
  const winner = await c.stored();
  await c.denied(await mutate(c, operation), 409);
  await c.unchanged();
  expect(await ledger(c)).toEqual({ operation: 'send', kind: 'outgoing' });
  expect(await c.stored()).toEqual(winner);
  expect(await c.accepted(await c.send())).toEqual(first);
  await c.unchanged();
}
async function operationFirst(c: OutgoingCase, operation: Operation): Promise<void> {
  const response = await mutate(c, operation);
  expect(response.status).toBe(200);
  const originalScope = c.scope,
    originalKey = c.request.idempotency_key,
    owner = await ledger(c);
  const before = await c.f.state.counts(originalScope);
  c.command = { ...(await c.f.command(c.actor)), idempotency_key: originalKey };
  await c.baseline();
  await c.denied(await c.send(), 409);
  await c.unchanged();
  expect(await c.f.state.counts(originalScope)).toEqual(before);
  expect(await ledger(c)).toEqual(owner);
  expect(owner.kind).not.toBe('outgoing');
}
export function registerOutgoingNamespaceCases(current: OutgoingCaseGetter): void {
  it.each(operations)(
    '$id common ledger protects $operation namespace in $first order',
    async (row) => {
      const c = current();
      await prepare(c, row.operation);
      if (row.first === 'send') await sendFirst(c, row.operation);
      else await operationFirst(c, row.operation);
    },
  );
}
