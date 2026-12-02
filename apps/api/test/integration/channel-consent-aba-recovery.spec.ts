import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import { openTransferHttpFixture, type TransferHttpFixture } from '../fixtures/transfer-http.js';
import type { SessionSubject } from '../fixtures/session-state.js';
let f: TransferHttpFixture;
beforeAll(async () => {
  f = await openTransferHttpFixture();
});
afterAll(async () => {
  await f.close();
});
async function prepared() {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  await f.transferred(await f.transfer(s, subject));
  const session = await f.start(s, subject, 1, 1);
  return { s, subject, session };
}
function selection(
  subject: SessionSubject,
  session: string,
  ref: Readonly<{ consent_id: string; consent_version: number }> | null = null,
) {
  return {
    subjectId: subject.id,
    expectedAssignmentVersion: 1,
    expectedGeneration: 7,
    expectedSessionId: session,
    conversationId: subject.conversationId,
    accountId: subject.accountId,
    ...(ref === null ? {} : { consentId: ref.consent_id, consentVersion: ref.consent_version }),
  };
}
async function rejected(response: Response, status: number, code: string): Promise<void> {
  expect(response.status).toBe(status);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(code);
}
it('never revives queued A after account choices A to B to A and refuses the superseded key', async () => {
  const { s, subject, session } = await prepared(),
    oldKey = randomUUID();
  const a = await f.acknowledged(await f.ack(s, subject, session, { idempotency_key: oldKey }));
  const account = s.accountIds[1];
  if (!account) throw new Error('Missing actual second account');
  const other = await f.own.route(s, subject, account);
  const b = await f.acknowledged(await f.ack(s, other, session));
  const current = await f.acknowledged(await f.ack(s, subject, session));
  expect([a.consent_version, b.consent_version, current.consent_version]).toEqual([1, 2, 3]);
  expect(current.consent_id).not.toBe(a.consent_id);
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, a) }),
  ).toMatchObject({ status: 'rejected', errorCode: 'CHANNEL_CHOICE_REQUIRED' });
  expect(await f.http.channelConsent(s, { selection: selection(other, session, b) })).toMatchObject(
    { status: 'rejected', errorCode: 'CHANNEL_CHOICE_REQUIRED' },
  );
  expect(
    await f.http.channelConsent(s, { selection: selection(subject, session, current) }),
  ).toMatchObject({ status: 'found' });
  const before = await f.own.snapshot(s);
  await rejected(
    await f.ack(s, subject, session, { idempotency_key: oldKey }),
    409,
    'CONSENT_SUPERSEDED',
  );
  expect(await f.own.snapshot(s)).toEqual(before);
});
