import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxSessionCommandResponse } from '@app/contracts';
import { openTransferHttpFixture, type TransferHttpFixture } from '../fixtures/transfer-http.js';
import {
  heldTransfer,
  witnessTransferDenied,
  releaseTransfer,
  raceError,
  revokeTransferGroups,
  sessionRaceCommand,
} from '../fixtures/transfer-race-support.js';
let f: TransferHttpFixture;
beforeAll(async () => {
  f = await openTransferHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it.each(['same-key', 'different-key'] as const)(
  'serializes two transfers with %s and preserves exactly one effect',
  async (mode) => {
    const s = await f.seed(),
      subject = await f.state.subject(s),
      key = randomUUID();
    await f.state.responsibility(s, subject);
    await f.state.message(s, subject, { historyGroupId: subject.groupId });
    const history = await f.state.messages(s),
      next = f.http.events.filter((e) => e.type === 'paused').length + 1;
    await f.http.arm({ ...s, targetId: subject.id }, 'session-command-pause');
    const first = f.transfer(s, subject, { idempotency_key: key }),
      pending: Promise<unknown>[] = [first];
    try {
      const holder = await heldTransfer(f, next),
        second = f.transfer(s, subject, {
          idempotency_key: mode === 'same-key' ? key : randomUUID(),
        });
      pending.push(second);
      await witnessTransferDenied(f, holder);
      await f.http.release();
      const winner = await f.transferred(await first);
      if (mode === 'same-key') expect(await f.transferred(await second)).toEqual(winner);
      else await raceError(await second, 'VERSION_CONFLICT');
      const final = await f.own.snapshot(s);
      expect(final['dialog_commands']).toHaveLength(1);
      expect(final['change_intents']).toHaveLength(1);
      expect(final['transfer_reply_accounts']).toHaveLength(1);
      expect(final['responsibilities']).toEqual([
        expect.objectContaining({ close_reason: 'transfer', group_id: subject.groupId }),
      ]);
      expect(await f.state.messages(s)).toEqual(history);
      expect(await f.own.subject(s, subject.id)).toMatchObject({
        version: 1,
        assignment_version: 1,
      });
    } finally {
      await releaseTransfer(f, pending);
    }
  },
);
it.each([
  { action: 'start', firstTransfer: true },
  { action: 'start', firstTransfer: false },
  { action: 'close', firstTransfer: true },
  { action: 'close', firstTransfer: false },
] as const)(
  'serializes transfer and actual $action with transfer first=$firstTransfer',
  async ({ action, firstTransfer }) => {
    const s = await f.seed(),
      subject = await f.state.subject(s);
    if (action === 'close') await f.state.responsibility(s, subject);
    const next = f.http.events.filter((e) => e.type === 'paused').length + 1;
    await f.http.arm({ ...s, targetId: subject.id }, 'session-command-pause');
    const transfer = () => f.transfer(s, subject),
      session = () => sessionRaceCommand(f, s, { subject, action });
    const first = firstTransfer ? transfer() : session(),
      pending: Promise<unknown>[] = [first];
    try {
      const holder = await heldTransfer(f, next),
        second = firstTransfer ? session() : transfer();
      pending.push(second);
      await witnessTransferDenied(f, holder);
      await f.http.release();
      if (firstTransfer) await f.transferred(await first);
      else MessageBoxSessionCommandResponse.parse(await f.json(await first));
      await raceError(
        await second,
        firstTransfer && action === 'close' ? 'OWNERSHIP_CHANGED' : 'VERSION_CONFLICT',
      );
      const final = await f.own.snapshot(s);
      expect(final['dialog_commands']).toHaveLength(1);
      expect(final['change_intents']).toHaveLength(1);
      expect(final['transfer_reply_accounts']).toHaveLength(firstTransfer ? 1 : 0);
      expect(await f.own.subject(s, subject.id)).toMatchObject({
        version: 1,
        assignment_version: firstTransfer ? 1 : 0,
      });
    } finally {
      await releaseTransfer(f, pending);
    }
  },
);
it.each([true, false])(
  'serializes transfer and actual consent with transfer first=%s',
  async (firstTransfer) => {
    const s = await f.seed(),
      subject = await f.state.subject(s);
    await f.transferred(await f.transfer(s, subject));
    const session = await f.start(s, subject, 1, 1),
      next = f.http.events.filter((e) => e.type === 'paused').length + 1;
    await f.http.arm({ ...s, targetId: subject.id }, 'session-command-pause');
    const transfer = () =>
      f.transfer(s, subject, {
        expected_version: 2,
        expected_assignment_version: 1,
        target_group_id: subject.groupId,
      });
    const consent = () => f.ack(s, subject, session);
    const first = firstTransfer ? transfer() : consent(),
      pending: Promise<unknown>[] = [first];
    try {
      const holder = await heldTransfer(f, next),
        second = firstTransfer ? consent() : transfer();
      pending.push(second);
      await witnessTransferDenied(f, holder);
      await f.http.release();
      if (firstTransfer) {
        await f.transferred(await first);
        await raceError(await second, 'OWNERSHIP_CHANGED');
      } else {
        await f.acknowledged(await first);
        await f.transferred(await second);
      }
      const final = await f.own.snapshot(s);
      expect(final['channel_consents']).toHaveLength(firstTransfer ? 0 : 1);
      expect(final['dialog_commands']).toHaveLength(firstTransfer ? 3 : 4);
      expect(await f.own.subject(s, subject.id)).toMatchObject({
        version: 3,
        assignment_version: 2,
      });
    } finally {
      await releaseTransfer(f, pending);
    }
  },
);
it.each([true, false])(
  'serializes transfer and genuine Access revoke with transfer first=%s',
  async (firstTransfer) => {
    const s = await f.seed({ actorRole: 'manager' }),
      admin = await f.other(s),
      subject = await f.state.subject(s);
    const next = f.http.events.filter((e) => e.type === 'paused').length + 1;
    await f.http.arm(
      { ...(firstTransfer ? s : admin), targetId: subject.id },
      firstTransfer ? 'session-command-pause' : 'session-revoke-pause',
    );
    const transfer = () => f.transfer(s, subject),
      revoke = () => revokeTransferGroups(f, admin);
    const first = firstTransfer ? transfer() : revoke(),
      pending: Promise<unknown>[] = [first];
    try {
      const holder = await heldTransfer(f, next),
        second = firstTransfer ? revoke() : transfer();
      pending.push(second);
      await witnessTransferDenied(f, holder);
      await f.http.release();
      if (firstTransfer) {
        expect(await f.transferred(await first)).toEqual({ status: 'access_revoked' });
        expect((await second).status).toBe(200);
      } else {
        expect((await first).status).toBe(200);
        await raceError(await second, 'RESOURCE_UNAVAILABLE');
      }
      expect((await f.policy.read({ ...s, targetId: s.actorId })).groups).toEqual([]);
      expect(await f.own.subject(s, subject.id)).toMatchObject({
        version: firstTransfer ? 1 : 0,
        assignment_version: firstTransfer ? 1 : 0,
      });
      expect((await f.own.snapshot(s))['dialog_commands']).toHaveLength(firstTransfer ? 1 : 0);
    } finally {
      await releaseTransfer(f, pending);
    }
  },
);
