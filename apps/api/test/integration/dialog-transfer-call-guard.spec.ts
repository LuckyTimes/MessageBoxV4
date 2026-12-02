import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import { openTransferHttpFixture, type TransferHttpFixture } from '../fixtures/transfer-http.js';
let f: TransferHttpFixture;
beforeAll(async () => {
  f = await openTransferHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it('fails closed for the exact own empty physical call probe and recovers after its exact DROP', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    key = randomUUID();
  await f.state.responsibility(s, subject);
  await f.state.message(s, subject);
  const before = await f.own.snapshot(s),
    name = await f.own.createCallProbe();
  try {
    const response = await f.transfer(s, subject, { idempotency_key: key });
    expect(response.status).toBe(503);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(
      'DEPENDENCY_UNAVAILABLE',
    );
    expect(await f.own.snapshot(s)).toEqual(before);
  } finally {
    await f.own.dropCallProbe(name);
  }
  expect(await f.own.callProbeAbsent(name)).toBe(true);
  await f.transferred(await f.transfer(s, subject, { idempotency_key: key }));
  const final = await f.own.snapshot(s);
  expect(final['dialog_commands']).toHaveLength(1);
  expect(final['change_intents']).toHaveLength(1);
  expect(await f.own.subject(s, subject.id)).toMatchObject({ version: 1, assignment_version: 1 });
});
