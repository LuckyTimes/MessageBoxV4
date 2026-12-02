import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { CurrentLocalCookieAuthentication } from '../../src/modules/identity/presentation/local-auth.transport.js';
import {
  openPhonePersistenceFixture,
  type PhonePersistenceFixture,
} from '../fixtures/contact-phone-persistence.js';
import { contactMutationHeaders, seedContactCsrf } from '../fixtures/contact-mutation.js';

let fixture: PhonePersistenceFixture;
beforeAll(async () => {
  fixture = await openPhonePersistenceFixture();
});
afterAll(async () => {
  await fixture.close();
});

function gate() {
  let release: (() => void) | undefined;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    ready,
    release() {
      if (!release) throw new Error('Contact capture gate uninitialized');
      release();
    },
  };
}

async function deadline(pending: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Contact capture barrier deadline'));
    }, 6000);
  });
  try {
    await Promise.race([pending, expired]);
  } finally {
    clearTimeout(timer);
  }
}

function holdOriginalCookieCheck() {
  const entered = gate();
  const release = gate();
  const original = CurrentLocalCookieAuthentication.prototype.verifyMutation;
  const spy = vi
    .spyOn(CurrentLocalCookieAuthentication.prototype, 'verifyMutation')
    .mockImplementationOnce(async function (
      this: CurrentLocalCookieAuthentication,
      headers,
      signal,
    ) {
      const proof = await original.call(this, headers, signal);
      entered.release();
      await deadline(release.ready);
      return proof;
    });
  return { entered, release, spy };
}

it('captures raw name group headers and lossless nested phones before the original authentication await', async () => {
  const s = await fixture.cards.seed();
  await seedContactCsrf(fixture.cards.access, s);
  const owner = fixture.owner(fixture.repository, fixture.audit);
  const phones = { outer: [9223372036854775807n, 'Original'] };
  const command = { displayName: '  Original  ', phones, groupId: s.groupId };
  const headers = contactMutationHeaders(s.cookie);
  const held = holdOriginalCookieCheck();
  const pending = owner.execute(headers, command, randomUUID());
  try {
    await deadline(held.entered.ready);
    command.displayName = 'Changed';
    command.groupId = randomUUID();
    phones.outer[0] = 7n;
    phones.outer[1] = 'Changed';
    headers.cookie = 'mb_session=invalid';
    headers.origin = 'https://invalid.example.invalid';
    headers.csrfToken = 'invalid';
    held.release.release();
    const created = await pending;
    expect(created).toMatchObject({
      displayName: 'Original',
      groupId: s.groupId,
      phones: { outer: [9223372036854775807n, 'Original'] },
    });
    expect(await fixture.raw(s, created.id)).toEqual({
      shape: 'object',
      canonical: '{"outer": [9223372036854775807, "Original"]}',
    });
    expect(await fixture.counts(s)).toEqual({ subjects: 1, contacts: 1, audit: 1 });
  } finally {
    held.release.release();
    await Promise.allSettled([pending]);
    held.spy.mockRestore();
  }
});
