import { afterAll, beforeAll, expect, it } from 'vitest';
import { encodeContactJson } from '../../src/modules/messaging/domain/contact-json.encoder.js';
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

it('preserves bare int64 phones and distinct safe versions with no read effects', async () => {
  const s = await fixture.seed();
  const id = await fixture.cards.contact(s);
  await fixture.rawPhones(s, id);
  const before = await fixture.counts(s);
  expect(before).toEqual({
    subjects: 1,
    contacts: 1,
    conversations: 0,
    responsibilities: 0,
    commands: { relation: null, count: null },
    intents: { relation: null, count: null },
  });
  const result = await fixture.read(s, id);
  expect(encodeContactJson(result?.phones)).toBe(
    '[9223372036854775807,-9223372036854775808,{"empty":[]}]',
  );
  expect(result).toMatchObject({
    subjectVersion: 9007199254740991,
    assignmentVersion: 8,
    dialogGeneration: 9,
    historyVisibility: {
      policy: 'current-and-historical-v1',
      rule: 'current-subject-and-historical-groups',
    },
  });
  expect(Object.isFrozen(result)).toBe(true);
  expect(await fixture.counts(s)).toEqual(before);
});
