import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { it, expect } from 'vitest';
import { MessageBoxSessionCommandResponse } from '@app/contracts';
import type { OutgoingCaseGetter, OutgoingCase } from './outgoing-native-case.js';
import { payload, associations, bindCount } from './outgoing-attachment-observation.js';

export function registerOutgoingAttachmentLockCases(current: OutgoingCaseGetter): void {
  it('ATOMIC-014 public missing-consumer module rejects attachments and keeps text', async () => {
    const c = current();
    const runtime = c.f.access.database.runtimeUrl;
    await c.f.client.close();
    await c.f.client.start(runtime, false);
    c.restores.push(() => c.f.restart());
    c.command = { ...c.request, attachment_ids: [randomUUID()] };
    await c.denied(await c.send(), 503);
    await c.unchanged();
    expect(await associations(c)).toEqual([]);
    c.command = { ...c.request, attachment_ids: [] };
    await c.accepted(await c.send());
    await c.added();
  });

  it('ATOMIC-015 complete two-account locks admit public058-style existing-message reference', () =>
    multiAccount(current()));
  it('ATOMIC-016 actual missing rank40 rejects public058 record and rolls back', () =>
    missingLock(current()));
  it('ATOMIC-017 duplicate public registration rejects and keeps original participant', () =>
    duplicateRegistration(current()));
}

async function multiAccount(c: OutgoingCase): Promise<void> {
  const subject = await c.f.seed.history.subject(c.actor, {
    accountIds: c.actor.accountIds.slice(0, 2),
  });
  const response = await c.f.session(c.actor, subject.id, 'start');
  expect(response.status).toBe(200);
  const state = MessageBoxSessionCommandResponse.parse(await response.json()).current;
  const session = state.responsibility;
  if (session?.state !== 'active') throw new Error('Multi-account fixture session absent');
  const route = c.f.seed.history.route(subject);
  c.command = {
    ...c.request,
    subject_id: subject.id,
    account_id: route.accountId,
    conversation_id: route.id,
    session_id: session.session_id,
    expected_version: state.subject_version,
    expected_assignment_version: state.assignment_version,
    dialog_generation: state.dialog_generation,
    idempotency_key: randomUUID(),
  };
  await c.baseline();
  await payload(c);
  const offset = c.f.client.events.length;
  const result = await c.accepted(await c.send());
  await c.added();
  expect(
    c.f.client.events.slice(offset).filter((e) => e.stage === 'binding-required-locks'),
  ).toEqual([{ type: 'payload', stage: 'binding-required-locks', count: 3 }]);
  await c.baseline();
  expect(await c.accepted(await c.send())).toEqual(result);
  await c.unchanged();
  expect(bindCount(c, offset)).toBe(1);
  expect(await associations(c)).toHaveLength(1);
  expect(z.uuid().safeParse((await c.stored()).attachments[0]).success).toBe(true);
}

async function probe(
  c: OutgoingCase,
  mode: 'omit-message-lock' | 'registration-duplicate',
): Promise<void> {
  await c.f.client.control({
    type: 'proof',
    mode,
    cookie: c.actor.cookie,
    csrf: c.actor.csrf,
    tenantId: c.actor.tenantId,
    actorId: c.actor.actorId,
    subjectId: c.request.subject_id,
    accountId: c.request.account_id,
  });
}
async function missingLock(c: OutgoingCase): Promise<void> {
  await payload(c);
  await probe(c, 'omit-message-lock');
  await c.denied(await c.send(), 503);
  await c.unchanged();
  expect(await associations(c)).toEqual([]);
}
async function duplicateRegistration(c: OutgoingCase): Promise<void> {
  await payload(c);
  const offset = c.f.client.events.length;
  await probe(c, 'registration-duplicate');
  expect(c.f.client.events.slice(offset).filter((e) => e.type === 'proof-result')).toEqual([
    { type: 'proof-result', denied: true, code: 'DEPENDENCY_UNAVAILABLE' },
  ]);
  await c.accepted(await c.send());
  await c.added();
  expect(await associations(c)).toHaveLength(1);
}
