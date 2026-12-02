import { randomUUID } from 'node:crypto';
import { request } from 'node:http';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import { openTransferHttpFixture, type TransferHttpFixture } from '../fixtures/transfer-http.js';
import type { PolicyScenario } from '../fixtures/user-group-policy.js';
let f: TransferHttpFixture;
beforeAll(async () => {
  f = await openTransferHttpFixture();
});
afterAll(async () => {
  await f.close();
});
async function bad(response: Response): Promise<void> {
  expect(response.status).toBe(400);
  const body = MessageBoxApiError.parse(await response.json());
  f.observations.push({
    caseName: expect.getState().currentTestName,
    kind: 'protocol-rejected',
    status: response.status,
    body,
  });
  expect(body.error.code).toBe('VALIDATION_FAILED');
}
async function rawGetBody(s: PolicyScenario, id: string): Promise<number> {
  const url = f.http.sessionEndpoint(id).replace(/\/session$/, '/transfer-state');
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      { method: 'GET', headers: { cookie: s.cookie, 'content-length': '2' } },
      (res) => {
        const chunks: string[] = [];
        res.setEncoding('utf8');
        res.on('data', (chunk: unknown) => {
          if (typeof chunk !== 'string') {
            reject(new Error('Invalid own GET response chunk'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          const body: unknown = JSON.parse(chunks.join(''));
          f.observations.push({
            caseName: expect.getState().currentTestName,
            kind: 'protocol-GET-body',
            request: { method: 'GET', body: {} },
            status: res.statusCode,
            body,
          });
          resolve(res.statusCode ?? 0);
        });
      },
    );
    req.on('error', reject);
    req.setTimeout(15000, () => req.destroy(new Error('Own GET body deadline')));
    req.end('{}');
  });
}
it('returns no-store for the real three routes', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  const get = await f.get(s, subject.id);
  expect(get.status).toBe(200);
  expect(get.headers.get('cache-control')).toBe('no-store');
  const transfer = await f.transfer(s, subject);
  expect(transfer.headers.get('cache-control')).toBe('no-store');
  await f.transferred(transfer);
  const session = await f.start(s, subject, 1, 1),
    ack = await f.ack(s, subject, session);
  expect(ack.headers.get('cache-control')).toBe('no-store');
  await f.acknowledged(ack);
});
it('rejects GET query selectors and an actual GET body', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  const before = await f.own.snapshot(s);
  await bad(
    await fetch(
      f.http
        .sessionEndpoint(subject.id)
        .replace(/\/session$/, '/transfer-state?account_id=' + subject.accountId),
      { headers: { cookie: s.cookie } },
    ),
  );
  expect(await rawGetBody(s, subject.id)).toBe(400);
  expect(await f.own.snapshot(s)).toEqual(before);
});
it('rejects malformed UUID and unknown fields on both new mutation routes', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  const before = await f.own.snapshot(s);
  await bad(await f.transfer(s, subject, { target_group_id: 'invalid' }));
  await bad(await f.transfer(s, subject, { invented: true }));
  await bad(await f.ack(s, subject, randomUUID(), { invented: true }));
  expect(await f.own.snapshot(s)).toEqual(before);
});
it.each(['tenant_admin', 'manager'] as const)(
  'captures original transfer headers and command before await for %s',
  async (actorRole) => {
    const s = await f.seed({ actorRole }),
      subject = await f.state.subject(s);
    const input = {
      operation: 'transfer',
      command: {
        subjectId: subject.id,
        idempotencyKey: randomUUID(),
        expectedVersion: 0,
        expectedAssignmentVersion: 0,
        expectedGeneration: 7,
        targetGroupId: s.groupIds[1],
      },
    };
    const event = await f.http.transferControl(s, input);
    f.observations.push({
      caseName: expect.getState().currentTestName,
      kind: 'immutable-public-transfer',
      input,
      result: event,
    });
    expect(event).toMatchObject({ status: 'found', count: actorRole === 'manager' ? 0 : 1 });
    expect(await f.own.subject(s, subject.id)).toMatchObject({
      version: 1,
      current_group_id: s.groupIds[1],
    });
  },
);
it('captures original consent headers and complete command before await', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s);
  await f.transferred(await f.transfer(s, subject));
  const session = await f.start(s, subject, 1, 1);
  const input = {
    operation: 'consent',
    command: {
      subjectId: subject.id,
      idempotencyKey: randomUUID(),
      expectedAssignmentVersion: 1,
      expectedGeneration: 7,
      expectedSessionId: session,
      conversationId: subject.conversationId,
      accountId: subject.accountId,
    },
  };
  const result = await f.http.transferControl(s, input);
  f.observations.push({
    caseName: expect.getState().currentTestName,
    kind: 'immutable-public-consent',
    input,
    result,
  });
  expect(result).toMatchObject({ status: 'found', count: 1 });
  expect((await f.own.snapshot(s))['channel_consents']).toHaveLength(1);
});
