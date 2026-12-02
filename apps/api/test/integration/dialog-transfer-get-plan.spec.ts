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
it('restarts discovery for a genuinely added account and holds the complete actual T20 plan', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    account = s.accountIds[1];
  if (!account) throw new Error('Missing real second account');
  await f.state.responsibility(s, subject);
  const offset = f.http.events.length,
    next = f.http.events.filter((event) => event.type === 'paused').length + 1;
  await f.http.arm({ ...s, targetId: subject.id }, 'transfer-get-add');
  const pending = f.current(s, subject.id);
  try {
    await f.http.marker('paused', next);
    await f.own.route(s, subject, account);
    await f.http.release();
    const result = await pending;
    expect(result.candidates.map((route) => route.account_id).sort()).toEqual(
      [...s.accountIds].sort(),
    );
    const events = f.http.events.slice(offset);
    expect(
      events
        .filter((event) => event.stage === 'actual-036-main-complete-plan')
        .map((event) => event.accountIds),
    ).toEqual([[subject.accountId], [...s.accountIds].sort()]);
    expect(events.filter((event) => event.stage === 'actual-036-discovery-committed')).toHaveLength(
      2,
    );
  } finally {
    await f.http.release();
    await Promise.allSettled([pending]);
  }
});
it('accepts a removed route while retaining the complete extra predeclared account lock', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    account = s.accountIds[1];
  if (!account) throw new Error('Missing real second account');
  const route = await f.own.route(s, subject, account);
  await f.state.responsibility(s, subject);
  const offset = f.http.events.length,
    next = f.http.events.filter((event) => event.type === 'paused').length + 1;
  await f.http.arm({ ...s, targetId: subject.id }, 'transfer-get-remove');
  const pending = f.current(s, subject.id);
  try {
    await f.http.marker('paused', next);
    await f.access.database.admin.query(
      'DELETE FROM messaging.conversations WHERE tenant_id=$1 AND id=$2',
      [s.tenantId, route.conversationId],
    );
    await f.http.release();
    expect((await pending).candidates.map((candidate) => candidate.account_id)).toEqual([
      subject.accountId,
    ]);
    expect(
      f.http.events
        .slice(offset)
        .filter((event) => event.stage === 'actual-036-main-complete-plan')
        .map((event) => event.accountIds),
    ).toEqual([[...s.accountIds].sort()]);
  } finally {
    await f.http.release();
    await Promise.allSettled([pending]);
  }
});
it('bounds three genuine new-account plan changes without truncation or a fourth discovery', async () => {
  const s = await f.seed({ accounts: 4 }),
    subject = await f.state.subject(s);
  const offset = f.http.events.length,
    first = f.http.events.filter((event) => event.type === 'paused').length + 1;
  await f.http.arm({ ...s, targetId: subject.id }, 'transfer-get-churn');
  const pending = f.get(s, subject.id);
  try {
    for (const [index, account] of s.accountIds.slice(1).entries()) {
      await f.http.marker('paused', first + index);
      await f.own.route(s, subject, account);
      await f.http.release();
    }
    const response = await pending;
    expect(response.status).toBe(409);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('TRANSACTION_BUSY');
    const events = f.http.events.slice(offset);
    expect(events.filter((event) => event.stage === 'actual-036-discovery-committed')).toHaveLength(
      3,
    );
    expect(
      events
        .filter((event) => event.stage === 'actual-036-main-complete-plan')
        .map((event) => event.accountIds),
    ).toEqual([
      s.accountIds.slice(0, 1).sort(),
      s.accountIds.slice(0, 2).sort(),
      s.accountIds.slice(0, 3).sort(),
    ]);
  } finally {
    await f.http.release();
    await Promise.allSettled([pending]);
  }
});
