import { afterAll, beforeAll, expect, it } from 'vitest';
import { openDialogListFixture, type DialogListFixture } from '../fixtures/dialog-list.js';

let fixture: DialogListFixture;
const query = { mode: 'all', groupIds: [], accountId: null, q: '' } as const;
beforeAll(async () => {
  fixture = await openDialogListFixture();
});
afterAll(async () => {
  await fixture.close();
});

it('holds genuine list T10S against real owning Access revoke then redacts the next list', async () => {
  const s = await fixture.seed();
  const historical = await fixture.cards.group(s);
  const id = await fixture.cards.contact(s);
  const active = await fixture.responsibility(s, id, { groupId: historical });
  const ready = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  const reading = fixture.cards.run(
    s,
    id,
    async (scope, proof) => {
      const result = await fixture.dialogOperation().execute(scope, proof, query);
      ready.resolve(undefined);
      await release.promise;
      return result.snapshot;
    },
    { tenant: 'exclusive', subject: 'none' },
  );
  let revoking: Promise<void> | undefined;
  let attempt: Promise<void> | undefined;
  try {
    await Promise.race([ready.promise, reading]);
    revoking = fixture.revokeHistorical(s);
    attempt = fixture.waitForExclusiveAttempt();
    await Promise.race([
      attempt,
      revoking.then(() => {
        throw new Error('Access revoke committed before the list released T10X');
      }),
    ]);
  } finally {
    release.resolve(undefined);
    await Promise.allSettled([reading, revoking, attempt]);
  }
  expect((await reading).items[0]?.responsibility).toMatchObject({ session_id: active.sessionId });
  await revoking;
  expect((await fixture.list(s)).items[0]?.responsibility).toBeNull();
});
it('observes a committed real historical revoke before admitting a new snapshot', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  await fixture.responsibility(s, id, { groupId: await fixture.cards.group(s) });
  expect((await fixture.list(s)).items[0]?.responsibility?.state).toBe('active');
  await fixture.revokeHistorical(s);
  expect((await fixture.list(s)).items[0]?.responsibility).toBeNull();
});
it('rejects copied plan facts before the actual SQL projection', async () => {
  const s = await fixture.seed();
  await fixture.cards.run(
    s,
    s.actorId,
    async (scope, proof) => {
      const plan = await fixture.cards.plan(scope, proof);
      const facts = await fixture.cards.access.services.read.revalidate(scope, plan);
      await expect(fixture.dialogReader().snapshot(scope, facts, query)).rejects.toMatchObject({
        code: 'ACCESS_DENIED',
      });
    },
    { subject: 'none' },
  );
});
it('rejects a genuine plan after its original transaction scope closes', async () => {
  const s = await fixture.seed();
  const saved = await fixture.cards.run(
    s,
    s.actorId,
    async (scope, proof) => ({
      scope,
      plan: await fixture.cards.plan(scope, proof),
    }),
    { subject: 'none' },
  );
  await expect(
    fixture.dialogReader().snapshot(saved.scope, saved.plan, query),
  ).rejects.toMatchObject({
    code: 'DEPENDENCY_UNAVAILABLE',
  });
});
