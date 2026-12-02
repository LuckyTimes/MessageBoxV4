import { afterAll, beforeAll, expect, it } from 'vitest';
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

it('holds a coherent old snapshot until a controlled admin writer under a genuine same-subject X fence can publish the new snapshot', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  await fixture.conversation(s, id);
  await fixture.responsibility(s, id);
  const ready = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  let writerEntered = false;
  const reading = fixture.cards.run(s, id, async (scope, proof) => {
    const result = await fixture.operation().execute(scope, proof, id);
    ready.resolve(undefined);
    await release.promise;
    return result;
  });
  await ready.promise;
  const writing = fixture.cards.run(
    s,
    id,
    async (scope) => {
      writerEntered = true;
      await fixture.writeSnapshot(scope, s, id);
    },
    { subject: 'exclusive' },
  );
  try {
    await fixture.waitForExclusiveAttempt();
    expect(writerEntered).toBe(false);
  } finally {
    release.resolve(undefined);
  }
  const old = await reading;
  await writing;
  expect(old?.displayName).toBe('Card ' + id);
  expect(old?.conversations[0]?.kind).toBe('direct');
  expect(old?.responsibility).toMatchObject({ ownerUserId: s.targetId });
  const current = await fixture.read(s, id);
  expect(current?.displayName).toBe('New snapshot');
  expect(current?.conversations[0]?.kind).toBe('channel');
  expect(current?.responsibility).toMatchObject({ ownerUserId: s.actorId });
});
