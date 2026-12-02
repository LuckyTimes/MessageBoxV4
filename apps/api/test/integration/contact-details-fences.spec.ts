import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { AfterCardQueryRead } from '../fixtures/contact-facade.js';
import {
  openContactDetailsFixture,
  type ContactDetailsFixture,
} from '../fixtures/contact-details.js';

let fixture: ContactDetailsFixture;
beforeAll(async () => {
  fixture = await openContactDetailsFixture();
});
afterAll(async () => {
  await fixture.close();
});

it('rejects copied facts instead of accepting them as an opaque read plan', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  await fixture.cards.run(s, id, async (scope, proof) => {
    const plan = await fixture.cards.plan(scope, proof);
    const facts = await fixture.cards.access.services.read.revalidate(scope, plan);
    await expect(fixture.reader().find(scope, facts, id)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
});
it('rejects the genuine plan after its scope closes', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  const saved = await fixture.cards.run(s, id, async (scope, proof) => ({
    scope,
    plan: await fixture.cards.plan(scope, proof),
  }));
  await expect(fixture.reader().find(saved.scope, saved.plan, id)).rejects.toMatchObject({
    code: 'DEPENDENCY_UNAVAILABLE',
  });
});
it('rejects a genuine plan in a different live scope', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  const ready = Promise.withResolvers<object>();
  const finish = Promise.withResolvers<undefined>();
  const first = fixture.cards.run(s, id, async (scope, proof) => {
    ready.resolve(await fixture.cards.plan(scope, proof));
    await finish.promise;
  });
  try {
    await fixture.cards.run(s, id, async (scope) => {
      await expect(fixture.reader().find(scope, await ready.promise, id)).rejects.toMatchObject({
        code: 'ACCESS_DENIED',
      });
    });
  } finally {
    finish.resolve(undefined);
    await first;
  }
});
it('rejects missing T10 at lock admission before invoking the read callback', async () => {
  const s = await fixture.seed();
  const proof = await fixture.cards.access.services.authentication.verifyCookie(s.cookie);
  let entered = false;
  await expect(
    fixture.cards.access.services.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 30,
            namespace: 'messaging-subject',
            tenantId: s.tenantId,
            resourceId: randomUUID(),
            mode: 'shared',
          },
        ],
      },
      () => {
        entered = true;
        return Promise.resolve();
      },
    ),
  ).rejects.toMatchObject({ code: 'TRANSACTION_BUSY' });
  expect(entered).toBe(false);
});
it('rejects a genuine scope missing the exact subject fence', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  await expect(
    fixture.cards.run(
      s,
      id,
      async (scope, proof) =>
        fixture.reader().find(scope, await fixture.cards.plan(scope, proof), id),
      { subject: 'none' },
    ),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
});
it('canonicalizes UUID before planning while refusing a differently cased fence', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  expect((await fixture.read(s, id.toUpperCase()))?.id).toBe(id);
  await expect(
    fixture.cards.run(s, id.toUpperCase(), async (scope, proof) =>
      fixture.operation().execute(scope, proof, id),
    ),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
});
it('fences real owning Access historical-group revocation then redacts a fresh read', async () => {
  const s = await fixture.seed();
  const historical = await fixture.cards.group(s);
  const id = await fixture.cards.contact(s);
  const active = await fixture.responsibility(s, id, { groupId: historical });
  const ready = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  const reading = fixture.cards.run(s, id, async (scope, proof) => {
    const result = await fixture.operation().execute(scope, proof, id);
    ready.resolve(undefined);
    await release.promise;
    return result;
  });
  await ready.promise;
  const revoking = fixture.revokeHistorical(s);
  try {
    await fixture.waitForExclusiveAttempt();
  } finally {
    release.resolve(undefined);
  }
  expect((await reading)?.responsibility).toEqual(active);
  await revoking;
  expect((await fixture.read(s, id))?.responsibility).toBeNull();
});
it('rejects a dependency failure at the real post-query authority boundary', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  const reader = fixture.reader(
    new AfterCardQueryRead(fixture.cards.access.services.read, () =>
      Promise.reject(new DatabaseUnavailableError()),
    ),
  );
  await expect(
    fixture.cards.run(s, id, async (scope, proof) =>
      reader.find(scope, await fixture.cards.plan(scope, proof), id),
    ),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
});
