import { randomUUID } from 'node:crypto';
import { beforeEach, afterEach, expect, it } from 'vitest';
import {
  openSendEligibilityFixture,
  type SendEligibilityFixture,
} from '../fixtures/send-eligibility.js';
let f: SendEligibilityFixture;
beforeEach(async () => {
  f = await openSendEligibilityFixture();
});
afterEach(async () => {
  await f.close();
});
// Messaging inputs below are policy data, not a transfer producer, credential or dispatch proof.
it.each(['inherit', 'included', 'excluded', 'empty'] as const)(
  'evaluates scoped reply policy data under %s using current actual actor policy',
  async (mode) => {
    const s = await f.base.seed({ actorRole: 'manager' });
    await f.state.online(s);
    const selected = { included: [f.base.account(s, 1)], excluded: [f.base.account(s)], empty: [] };
    if (mode !== 'inherit') await f.state.selected(s, selected[mode]);
    const before = await f.state.snapshot(s);
    expect(await f.reply(s, f.state.reply(s))).toMatchObject({
      status: 'found',
      eligible: mode === 'inherit' || mode === 'included',
    });
    expect(await f.state.snapshot(s)).toEqual(before);
  },
);
it.each(['tenantId', 'subjectId', 'accountId', 'conversationId'] as const)(
  'denies mismatched original-reply %s policy data',
  async (field) => {
    const s = await f.base.seed({ actorRole: 'manager' });
    await f.state.online(s);
    const data = f.state.reply(s);
    expect(
      await f.reply(s, {
        ...data,
        originalReplyFacts: { ...data.linkedAccount, [field]: randomUUID() },
      }),
    ).toMatchObject({ status: 'found', eligible: false });
  },
);
it.each(['nonowner', 'inactive', 'foreign', 'wrong-subject'] as const)(
  'denies %s responsibility policy data even for exact original account',
  async (kind) => {
    const s = await f.base.seed({ actorRole: 'manager' });
    await f.state.online(s);
    const data = f.state.reply(s);
    const patch = {
      nonowner: { ownerId: s.targetId },
      inactive: { isActive: false },
      foreign: { tenantId: randomUUID() },
      'wrong-subject': { subjectId: randomUUID() },
    }[kind];
    expect(
      await f.reply(s, {
        ...data,
        activeResponsibility: {
          tenantId: s.tenantId,
          subjectId: data.subjectFacts.subjectId,
          ownerId: s.actorId,
          isActive: true,
          ...patch,
        },
      }),
    ).toMatchObject({ status: 'found', eligible: false });
  },
);
it('denies an unreadable current subject despite exact original and owned active responsibility', async () => {
  const s = await f.base.seed({ actorRole: 'manager' });
  await f.state.online(s);
  const data = f.state.reply(s);
  expect(
    await f.reply(s, {
      ...data,
      subjectFacts: { ...data.subjectFacts, currentGroupId: f.base.group(s, 1) },
    }),
  ).toMatchObject({ eligible: false });
});
it('denies a foreign subject policy input without treating its fields as principal authority', async () => {
  const s = await f.base.seed({ actorRole: 'manager' });
  await f.state.online(s);
  const data = f.state.reply(s);
  expect(
    await f.reply(s, { ...data, subjectFacts: { ...data.subjectFacts, tenantId: randomUUID() } }),
  ).toMatchObject({ eligible: false });
});
it('does not invent an original reply exception when its facts are absent', async () => {
  const s = await f.base.seed({ actorRole: 'manager' });
  await f.state.online(s);
  const data = f.state.reply(s);
  expect(await f.reply(s, { ...data, originalReplyFacts: null })).toMatchObject({
    eligible: false,
  });
});
it('permits the ordinary base account with ownership and no original-reply exception', async () => {
  const s = await f.base.seed({ actorRole: 'manager' });
  await f.state.online(s);
  const data = f.state.reply(s, 0);
  expect(await f.reply(s, { ...data, originalReplyFacts: null })).toMatchObject({ eligible: true });
});
it('requires current owner availability for the exact original reply account', async () => {
  const s = await f.base.seed({ actorRole: 'manager' });
  await f.state.online(s);
  const data = f.state.reply(s);
  await f.state.status(s, data.linkedAccount.accountId, 'disabled');
  expect(await f.reply(s, data)).toMatchObject({ eligible: false });
});
it('keeps selected-empty effective for an actual administrator reply policy', async () => {
  const s = await f.base.seed();
  await f.state.online(s);
  await f.state.selected(s, []);
  expect(await f.reply(s, f.state.reply(s))).toMatchObject({ eligible: false });
});
