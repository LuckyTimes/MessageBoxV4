import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import {
  AfterCardQueryRead,
  openContactFacadeFixture,
  type ContactFacadeFixture,
} from '../fixtures/contact-facade.js';

let fixture: ContactFacadeFixture;
beforeAll(async () => {
  fixture = await openContactFacadeFixture();
});
afterAll(async () => {
  await fixture.close();
});
const empty = { subjects: 0, contacts: 0, audit: 0 };
function command(contactId = randomUUID()) {
  return { contactId, displayName: '  New card  ', phones: ['+123'], correlationId: randomUUID() };
}
it.each(['manager', 'tenant_admin'] as const)(
  'reads a finite actual-version card for %s',
  async (role) => {
    const scenario = await fixture.seed(role);
    const id = await fixture.contact(scenario);
    const card = await fixture.find(scenario, id);
    expect(card).toEqual({
      id,
      displayName: 'Card ' + id,
      phones: ['+123', { label: ['+456'] }],
      subjectVersion: 7,
    });
    expect(Object.isFrozen(card)).toBe(true);
    expect(Object.isFrozen(card?.phones)).toBe(true);
  },
);
it('returns null for a same-tenant hidden contact', async () => {
  const scenario = await fixture.seed();
  const id = await fixture.contact(scenario, { groupId: await fixture.group(scenario, false) });
  expect(await fixture.find(scenario, id)).toBeNull();
});
it('returns null for a foreign contact without disclosing its version', async () => {
  const scenario = await fixture.seed();
  const foreign = await fixture.seed();
  expect(await fixture.find(scenario, await fixture.contact(foreign))).toBeNull();
});
it('returns null for a missing contact', async () => {
  const scenario = await fixture.seed();
  expect(await fixture.find(scenario, randomUUID())).toBeNull();
});
it('requires an actual same-subject account association for a null-group card', async () => {
  const scenario = await fixture.seed();
  const id = await fixture.contact(scenario, { groupId: null });
  const other = await fixture.contact(scenario, { groupId: null });
  await fixture.conversation(scenario, other);
  expect(await fixture.find(scenario, id)).toBeNull();
  await fixture.conversation(scenario, id);
  expect(await fixture.find(scenario, id)).toMatchObject({ id, subjectVersion: 7 });
});
it('does not turn a conversation subject into a contact card', async () => {
  const scenario = await fixture.seed();
  const id = await fixture.contact(scenario, { kind: 'conversation' });
  expect(await fixture.find(scenario, id)).toBeNull();
});
it('refuses malformed new phone data before any business writes', async () => {
  const scenario = await fixture.seed();
  const input = { ...command(), phones: null };
  await expect(
    fixture.run(
      scenario,
      input.contactId,
      (scope, proof) => fixture.facade.create(scope, proof, input),
      { subject: 'exclusive' },
    ),
  ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  expect(await fixture.counts(scenario, input.contactId)).toEqual(empty);
});

it('rejects copied authority data instead of accepting it as a read plan', async () => {
  const scenario = await fixture.seed();
  const id = await fixture.contact(scenario);
  await fixture.run(scenario, id, async (scope, proof) => {
    const plan = await fixture.plan(scope, proof);
    const facts = await fixture.access.services.read.revalidate(scope, plan);
    await expect(fixture.facade.find(scope, facts, id)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
});
it('rejects a closed scope and its original read plan', async () => {
  const scenario = await fixture.seed();
  const id = await fixture.contact(scenario);
  const saved = await fixture.run(scenario, id, async (scope, proof) => ({
    scope,
    plan: await fixture.plan(scope, proof),
  }));
  await expect(fixture.facade.find(saved.scope, saved.plan, id)).rejects.toMatchObject({
    code: 'DEPENDENCY_UNAVAILABLE',
  });
});
it('rejects a genuine read plan belonging to another live scope', async () => {
  const scenario = await fixture.seed();
  const id = await fixture.contact(scenario);
  let publish: (plan: object) => void = () => {
    throw new Error('Plan barrier not initialized');
  };
  const available = new Promise<object>((resolve) => {
    publish = resolve;
  });
  let finish: () => void = () => {
    throw new Error('Completion barrier not initialized');
  };
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const outer = fixture.run(scenario, id, async (scope, proof) => {
    publish(await fixture.plan(scope, proof));
    await finished;
  });
  const inner = fixture.run(scenario, id, async (scope) => {
    try {
      await expect(fixture.facade.find(scope, await available, id)).rejects.toMatchObject({
        code: 'ACCESS_DENIED',
      });
    } finally {
      finish();
    }
  });
  await Promise.all([outer, inner]);
});

it('requires the planned subject fence before a sensitive card query', async () => {
  const scenario = await fixture.seed();
  const id = await fixture.contact(scenario);
  await expect(
    fixture.run(
      scenario,
      id,
      async (scope, proof) => fixture.facade.find(scope, await fixture.plan(scope, proof), id),
      { subject: 'none' },
    ),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
});
it('commits one new card and audit in the outer transaction', async () => {
  const scenario = await fixture.seed();
  const input = command();
  const card = await fixture.run(
    scenario,
    input.contactId,
    (scope, proof) => fixture.facade.create(scope, proof, input),
    { subject: 'exclusive' },
  );
  expect(card).toEqual({
    id: input.contactId,
    displayName: 'New card',
    phones: input.phones,
    subjectVersion: 0,
  });
  expect(await fixture.counts(scenario, input.contactId)).toEqual({
    subjects: 1,
    contacts: 1,
    audit: 1,
  });
});
it('rolls contact subject and audit back when the outer mandatory stage fails', async () => {
  const scenario = await fixture.seed();
  const input = command();
  await expect(
    fixture.run(
      scenario,
      input.contactId,
      async (scope, proof) => {
        await fixture.facade.create(scope, proof, input);
        throw new DatabaseUnavailableError();
      },
      { subject: 'exclusive' },
    ),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  expect(await fixture.counts(scenario, input.contactId)).toEqual(empty);
});
it('refuses create without a preplanned exclusive subject lock before business writes', async () => {
  const scenario = await fixture.seed();
  const input = command();
  await expect(
    fixture.run(scenario, input.contactId, (scope, proof) =>
      fixture.facade.create(scope, proof, input),
    ),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  expect(await fixture.counts(scenario, input.contactId)).toEqual(empty);
});
it('refuses a foreign original proof in the caller-owned scope before writes', async () => {
  const scenario = await fixture.seed();
  const foreign = await fixture.seed();
  const proof = await fixture.access.services.authentication.verifyCookie(foreign.cookie);
  const input = command();
  await expect(
    fixture.run(scenario, input.contactId, (scope) => fixture.facade.create(scope, proof, input), {
      subject: 'exclusive',
    }),
  ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  expect(await fixture.counts(scenario, input.contactId)).toEqual(empty);
});
it('refuses a reconstructed local proof and leaves no contact', async () => {
  const scenario = await fixture.seed();
  const input = command();
  await expect(
    fixture.run(scenario, input.contactId, (scope) => fixture.facade.create(scope, {}, input), {
      subject: 'exclusive',
    }),
  ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
  expect(await fixture.counts(scenario, input.contactId)).toEqual(empty);
});
it('preserves group-grant denial and leaves no partial new card', async () => {
  const scenario = await fixture.seed();
  const input = { ...command(), groupId: await fixture.group(scenario, false) };
  await expect(
    fixture.run(
      scenario,
      input.contactId,
      (scope, proof) => fixture.facade.create(scope, proof, input),
      { subject: 'exclusive' },
    ),
  ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  expect(await fixture.counts(scenario, input.contactId)).toEqual(empty);
});
it('captures nested phones and group before its first stage await', async () => {
  const scenario = await fixture.seed();
  const input = { ...command(), phones: [{ nested: ['before'] }], groupId: scenario.groupId };
  const hidden = await fixture.group(scenario, false);
  const card = await fixture.run(
    scenario,
    input.contactId,
    async (scope, proof) => {
      const pending = fixture.facade.create(scope, proof, input);
      input.phones[0]?.nested.push('after');
      input.groupId = hidden;
      return pending;
    },
    { subject: 'exclusive' },
  );
  expect(card.phones).toEqual([{ nested: ['before'] }]);
});
it('rejects dependency failure at the final post-query authority await', async () => {
  const scenario = await fixture.seed();
  const id = await fixture.contact(scenario);
  const facade = fixture.withReads(
    new AfterCardQueryRead(fixture.access.services.read, () =>
      Promise.reject(new DatabaseUnavailableError()),
    ),
  );
  await expect(
    fixture.run(scenario, id, async (scope, proof) =>
      facade.find(scope, await fixture.plan(scope, proof), id),
    ),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
});
it('rejects an actual owning membership change at the post-query authority boundary', async () => {
  const scenario = await fixture.seed('tenant_admin');
  const id = await fixture.contact(scenario);
  const facade = fixture.withReads(
    new AfterCardQueryRead(fixture.access.services.read, async (scope) => {
      await fixture.access.services.identity.updateMembership(scope, {
        userId: scenario.actorId,
        expectedConfigVersion: 1n,
        patch: { role: 'manager' },
      });
    }),
  );
  await expect(
    fixture.run(
      scenario,
      id,
      async (scope, proof) => facade.find(scope, await fixture.plan(scope, proof), id),
      { tenant: 'exclusive' },
    ),
  ).rejects.toMatchObject({ code: 'SESSION_UNAVAILABLE' });
});

it('rejects an invalid contact UUID before the protected SQL lookup', async () => {
  const scenario = await fixture.seed();
  await expect(
    fixture.run(scenario, randomUUID(), async (scope, proof) =>
      fixture.facade.find(scope, await fixture.plan(scope, proof), 'not-a-uuid'),
    ),
  ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
});
it('resolves the actual compiled MessagingModule facade through Nest DI and genuine DB authority', async () => {
  const scenario = await fixture.seed();
  const id = await fixture.contact(scenario);
  expect(fixture.compiledFind(scenario, id)).toEqual({
    status: 'PASS',
    card: {
      id,
      displayName: 'Card ' + id,
      phones: ['+123', { label: ['+456'] }],
      subjectVersion: 7,
    },
  });
}, 20000);
