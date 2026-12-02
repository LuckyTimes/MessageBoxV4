import type { PolicyScenario } from '../fixtures/user-group-policy.js';
import type { PolicyEvent } from '../fixtures/user-policy-http-events.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openBindingHttpFixture, type BindingHttpFixture } from '../fixtures/binding-http.js';
import type { BindingSubject } from '../fixtures/binding-seed.js';
let f: BindingHttpFixture;
beforeAll(async () => {
  f = await openBindingHttpFixture();
});
afterAll(async () => {
  await f.close();
});
async function scope(s: PolicyScenario, mode: string, command: unknown): Promise<PolicyEvent> {
  const observation: Record<string, unknown> = {
    kind: 'actual-public-in-scope',
    caseName: expect.getState().currentTestName ?? null,
    tenantId: s.tenantId,
    actorId: s.actorId,
    mode,
    command: structuredClone(command),
    before: await f.state.snapshot(s.tenantId),
  };
  f.observations.push(observation);
  try {
    const result = await f.http.bindingScope(s, mode, command);
    observation['result'] = result;
    return result;
  } finally {
    observation['after'] = await f.state.snapshot(s.tenantId);
  }
}
function version(subject: BindingSubject) {
  return {
    version: subject.version,
    assignmentVersion: subject.assignmentVersion,
    dialogGeneration: subject.generation,
  };
}
function command(source: BindingSubject, target: BindingSubject | null) {
  return {
    conversationId: source.conversationId,
    sourceSubjectId: source.id,
    accountId: source.accountId,
    expectedSource: version(source),
    idempotencyKey: randomUUID(),
    target:
      target === null
        ? { kind: 'new', displayName: 'Captured new name', phones: [{ nested: ['original'] }] }
        : { kind: 'existing', contactId: target.id, expected: version(target) },
  };
}
it.each(['existing', 'new'] as const)(
  'executes genuine original scope binding to %s with fresh-proof new replay',
  async (kind) => {
    const s = await f.seed(),
      source = await f.seedState.subject(s);
    const target = kind === 'existing' ? await f.seedState.subject(s, { kind: 'contact' }) : null;
    const result = await scope(s, kind === 'new' ? 'new-replay' : 'full', command(source, target));
    expect(result).toMatchObject({ status: 'found', count: 1 });
    expect(await f.state.rows(s.tenantId, 'messaging.dialog_commands')).toHaveLength(1);
    expect(await f.state.rows(s.tenantId, 'messaging.change_intents')).toHaveLength(2);
    expect(await f.state.rows(s.tenantId, 'messaging.contacts')).toHaveLength(1);
    const routes = await f.state.rows(s.tenantId, 'messaging.conversations');
    expect(routes.find((row) => row['id'] === source.conversationId)?.['subject_id']).toBe(
      result.messageId,
    );
  },
);
it.each(['missing-account', 'missing-source', 'missing-target', 'missing-ledger'])(
  'rejects incomplete genuine scope %s without effects',
  async (mode) => {
    const s = await f.seed(),
      source = await f.seedState.subject(s);
    const target = await f.seedState.subject(s, { kind: 'contact' });
    const before = await f.state.snapshot(s.tenantId);
    expect(await scope(s, mode, command(source, target))).toMatchObject({
      status: 'rejected',
    });
    expect(await f.state.snapshot(s.tenantId)).toEqual(before);
  },
);
it.each(['copied-scope', 'closed', 'copied-context'])(
  'rejects unregistered authority %s including old context in a new live scope',
  async (mode) => {
    const s = await f.seed(),
      source = await f.seedState.subject(s);
    const target = await f.seedState.subject(s, { kind: 'contact' });
    const before = await f.state.snapshot(s.tenantId),
      input = command(source, target);
    expect(await scope(s, mode, input)).toMatchObject({ status: 'rejected' });
    if (mode === 'copied-context')
      expect(await scope(s, 'old-context', input)).toMatchObject({
        status: 'rejected',
      });
    expect(await f.state.snapshot(s.tenantId)).toEqual(before);
  },
);
it('captures the original in-scope command before its first await', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s);
  const target = await f.seedState.subject(s, { kind: 'contact' });
  expect(await scope(s, 'immutable', command(source, target))).toMatchObject({
    status: 'found',
    messageId: target.id,
  });
  expect(await f.state.subject(s.tenantId, source.id)).toMatchObject({ version: 1 });
});
it('rejects the prepared new target when the caller held a different target', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s);
  const before = await f.state.snapshot(s.tenantId);
  expect(await scope(s, 'unheld-new', command(source, null))).toMatchObject({
    status: 'rejected',
  });
  expect(await f.state.snapshot(s.tenantId)).toEqual(before);
});
it('captures original facade headers and deep new-contact phones before any await', async () => {
  const s = await f.seed(),
    source = await f.seedState.subject(s);
  const result = await scope(s, 'normal-immutable', command(source, null));
  expect(result).toMatchObject({ status: 'found', count: 1 });
  const contacts = await f.state.rows(s.tenantId, 'messaging.contacts');
  expect(contacts[0]).toMatchObject({ id: result.messageId, phones: [{ nested: ['original'] }] });
  const subject = await f.state.subject(s.tenantId, String(result.messageId));
  expect(subject).toMatchObject({ version: 1 });
});
it.each(['foreign-source', 'invalid-uuid', 'non-contact-target'])(
  'rejects scoped boundary %s without writes or leaked result',
  async (mode) => {
    const s = await f.seed(),
      source = await f.seedState.subject(s);
    const target = await f.seedState.subject(s, {
      kind: mode === 'non-contact-target' ? 'conversation' : 'contact',
    });
    const foreign = await f.seed(),
      other = await f.seedState.subject(foreign);
    const input = command(source, target);
    if (mode === 'foreign-source') input.sourceSubjectId = other.id;
    if (mode === 'invalid-uuid') input.conversationId = 'invalid';
    const before = await f.state.snapshot(s.tenantId);
    expect(await scope(s, 'full', input)).toMatchObject({ status: 'rejected' });
    expect(await f.state.snapshot(s.tenantId)).toEqual(before);
  },
);
