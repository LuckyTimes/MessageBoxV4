import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { OutgoingCase, OutgoingCaseGetter } from './outgoing-native-case.js';
import { registerOutgoingNamespaceCases } from './outgoing-native-namespace.js';

async function document(c: OutgoingCase): Promise<void> {
  c.command = { ...c.request, text: null, attachment_ids: [randomUUID()] };
  await c.f.client.control({ type: 'payload', mode: 'document', subjectId: c.request.subject_id });
}
async function conflict(c: OutgoingCase, body: unknown): Promise<void> {
  await c.denied(await c.send(body), 409);
  await c.unchanged();
}
async function route(
  c: OutgoingCase,
  index: number,
): Promise<Readonly<{ account_id: string; conversation_id: string }>> {
  const subject = await c.f.seed.subject(c.actor, index),
    r = c.f.seed.history.route(subject);
  await c.f.state.moveRoute(c.actor.tenantId, r.id, c.request.subject_id);
  return { account_id: r.accountId, conversation_id: r.id };
}
export function registerOutgoingIdempotencyCases(current: OutgoingCaseGetter): void {
  registerEquivalence(current);
  registerChanges(current);
  registerReferenceChanges(current);
  registerNamespaces(current);
  registerOutgoingNamespaceCases(current);
}
function registerEquivalence(current: OutgoingCaseGetter): void {
  it('COMMAND-016 omitted text defaults null and replays accepted attachment', async () => {
    const c = current();
    await document(c);
    const body: Record<string, unknown> = { ...c.request };
    delete body['text'];
    const first = await c.accepted(await c.send(body));
    await c.added();
    await c.baseline();
    expect(await c.accepted(await c.send())).toEqual(first);
    await c.unchanged();
    expect((await c.stored()).text).toBeNull();
  });
  it('COMMAND-017 omitted attachment list equals explicit empty list', async () => {
    const c = current(),
      body: Record<string, unknown> = { ...c.request };
    delete body['attachment_ids'];
    const first = await c.accepted(await c.send(body));
    await c.added();
    await c.baseline();
    expect(await c.accepted(await c.send())).toEqual(first);
    await c.unchanged();
  });
  it('COMMAND-018 null and empty text remain distinct accepted semantics', async () => {
    const c = current();
    await document(c);
    await c.accepted(await c.send());
    await c.added();
    await c.baseline();
    await conflict(c, { ...c.request, text: '' });
    expect((await c.stored()).text).toBeNull();
  });
  it('COMMAND-057 property order and Unicode escapes replay same intent', async () => {
    const c = current();
    c.command = { ...c.request, text: 'café' };
    const first = await c.accepted(await c.send());
    await c.added();
    await c.baseline();
    const body = JSON.stringify(Object.fromEntries(Object.entries(c.request).reverse())).replaceAll(
      'é',
      '\\u00e9',
    );
    expect(
      await c.accepted(
        await c.track(c.f.client.raw('messages', body, c.f.client.headers(c.actor))),
      ),
    ).toEqual(first);
    await c.unchanged();
  });
}
function registerChanges(current: OutgoingCaseGetter): void {
  it('COMMAND-044 changed literal conflicts and preserves winner', async () => {
    const c = current();
    await c.accepted(await c.send());
    const before = await c.stored();
    await c.baseline();
    await conflict(c, { ...c.request, text: 'Different literal' });
    expect(await c.stored()).toEqual(before);
  });
  it('COMMAND-045 authorized conversation and account-route changes each conflict', async () => {
    const c = current(),
      sameAccount = await route(c, 0),
      differentAccount = await route(c, 1);
    await c.accepted(await c.send());
    const before = await c.stored();
    await c.baseline();
    await conflict(c, { ...c.request, ...sameAccount });
    await conflict(c, { ...c.request, ...differentAccount });
    expect(await c.stored()).toEqual(before);
  });
  it('COMMAND-046 each expected version, assignment and generation changes fingerprint', async () => {
    const c = current();
    await c.accepted(await c.send());
    await c.baseline();
    for (const field of [
      'expected_version',
      'expected_assignment_version',
      'dialog_generation',
    ] as const)
      await conflict(c, { ...c.request, [field]: c.request[field] + 1 });
  });
}
function registerReferenceChanges(current: OutgoingCaseGetter): void {
  it('COMMAND-047 changed attachment reference conflicts without producer call', async () => {
    const c = current();
    await document(c);
    await c.accepted(await c.send());
    await c.baseline();
    const offset = c.f.client.events.length;
    await conflict(c, { ...c.request, attachment_ids: [randomUUID()] });
    expect(c.f.client.events.slice(offset).filter((e) => e.type === 'payload')).toEqual([]);
  });
  it('COMMAND-048 changed consent pair conflicts before new send authorization', async () => {
    const c = current();
    await c.accepted(await c.send());
    await c.baseline();
    await conflict(c, { ...c.request, consent_id: randomUUID(), consent_version: 1 });
  });
  it('COMMAND-060 different currently authorized subject conflicts', async () => {
    const c = current();
    await c.accepted(await c.send());
    const winner = await c.stored();
    await c.baseline();
    const other = await c.f.command(c.actor),
      scope = c.f.state.scope(c.actor.tenantId, c.actor.actorId, other);
    const before = await c.f.state.counts(scope);
    await conflict(c, { ...other, idempotency_key: c.request.idempotency_key });
    expect(await c.f.state.counts(scope)).toEqual(before);
    expect(await c.stored()).toEqual(winner);
  });
  it('COMMAND-061 changed session conflicts without changing original context', async () => {
    const c = current();
    await c.accepted(await c.send());
    const winner = await c.stored();
    await c.baseline();
    await conflict(c, { ...c.request, session_id: randomUUID() });
    expect(await c.stored()).toEqual(winner);
  });
}
function registerNamespaces(current: OutgoingCaseGetter): void {
  it.each([
    { id: 'COMMAND-058', actor: 'operator' },
    { id: 'COMMAND-059', actor: 'foreign' },
  ] as const)(
    '$id same literal key under different genuine principal is independent',
    async (row) => {
      const c = current(),
        first = await c.accepted(await c.send());
      await c.added();
      const firstStored = await c.stored();
      const actor = c.f.principals[row.actor],
        other = { ...(await c.f.command(actor)), idempotency_key: c.request.idempotency_key };
      const scope = c.f.state.scope(actor.tenantId, actor.actorId, other),
        before = await c.f.state.counts(scope);
      const second = await c.accepted(await c.track(c.f.send(actor, other)));
      expect(second.intent_id).not.toBe(first.intent_id);
      expect(second.message_id).not.toBe(first.message_id);
      expect(await c.f.state.counts(scope)).toEqual(
        Object.fromEntries(Object.entries(before).map(([k, v]) => [k, String(Number(v) + 1)])),
      );
      expect(await c.f.state.stored(scope, other.idempotency_key)).toMatchObject({
        actorId: actor.actorId,
        intentId: second.intent_id,
      });
      expect(await c.stored()).toEqual(firstStored);
    },
  );
}
