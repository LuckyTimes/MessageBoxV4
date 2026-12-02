import { afterEach, beforeEach, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import {
  openUserGroupPolicyFixture,
  paired,
  type UserGroupPolicyFixture,
} from '../fixtures/user-group-policy.js';

let fixture: UserGroupPolicyFixture;
beforeEach(async () => {
  fixture = await openUserGroupPolicyFixture();
});
afterEach(async () => {
  await fixture.close();
});

it('admits exactly one same-version assignment after both actual HTTP discoveries complete', async () => {
  const s = await fixture.seed();
  const current = await fixture.page(s);
  await fixture.http.arm(s, 'race');
  const first = fixture.http.put(s, 'groups', {
    ...paired(current),
    groupIds: [fixture.group(s, 1)],
  });
  const second = fixture.http.put(s, 'groups', { ...paired(current), groupIds: [] });
  let released = false;
  try {
    await fixture.http.marker('discovered', 2);
    expect(await fixture.state.read(s)).toMatchObject({ accessVersion: '11', identityIntents: 0 });
    await fixture.http.release();
    released = true;
    const responses = await Promise.all([first, second]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const loser = responses.find((response) => response.status === 409);
    if (!loser) throw new Error('Actual CAS loser response missing');
    expect(MessageBoxApiError.parse(await loser.json()).error.code).toBe('VERSION_CONFLICT');
    expect(await fixture.state.read(s)).toMatchObject({
      identityVersion: '9007199254740994',
      accessVersion: '12',
      accessRevision: '2',
      identityIntents: 1,
      accessIntents: 1,
      audits: 1,
    });
  } finally {
    if (!released) await fixture.http.release();
    await Promise.allSettled([first, second]);
  }
});
it('serializes selected policy against group replacement with one valid winner and no selection drift', async () => {
  const s = await fixture.seed();
  const current = await fixture.page(s);
  await fixture.http.arm(s, 'race');
  const selecting = fixture.http.put(s, 'send-policy', {
    ...paired(current),
    policy: { mode: 'selected', accountIds: [fixture.account(s)] },
  });
  const grouping = fixture.http.put(s, 'groups', {
    ...paired(current),
    groupIds: [fixture.group(s, 1)],
  });
  let released = false;
  try {
    await fixture.http.marker('discovered', 2);
    await fixture.http.release();
    released = true;
    const responses = await Promise.all([selecting, grouping]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const loser = responses.find((response) => response.status === 409);
    if (!loser) throw new Error('Actual CAS loser response missing');
    expect(MessageBoxApiError.parse(await loser.json()).error.code).toBe('VERSION_CONFLICT');
    const state = await fixture.state.read(s);
    const policyWon = responses[0].status === 200;
    expect(state.groups).toEqual([fixture.group(s, policyWon ? 0 : 1)]);
    expect(state.mode).toBe(policyWon ? 'selected' : 'inherit');
    expect(state.selected).toEqual(policyWon ? [fixture.account(s)] : []);
    expect(state).toMatchObject({ identityIntents: 1, accessIntents: 1, audits: 1 });
  } finally {
    if (!released) await fixture.http.release();
    await Promise.allSettled([selecting, grouping]);
  }
});
it('denies a fresh main intent after a controlled session revoke wins between discovery and admission', async () => {
  const s = fixture.self(await fixture.seed({ actorOwner: false, targetOwner: true }));
  const current = await fixture.page(s);
  const before = await fixture.state.read(s);
  await fixture.http.arm(s, 'race');
  const pending = fixture.http.put(s, 'groups', { ...paired(current), groupIds: [] });
  let released = false;
  try {
    await fixture.http.marker('discovered');
    await fixture.state.revoke(s);
    await fixture.http.release();
    released = true;
    const response = await pending;
    expect([401, 403]).toContain(response.status);
    expect(await fixture.state.read(s)).toEqual(before);
    expect([401, 403]).toContain((await fixture.http.get(s)).status);
  } finally {
    if (!released) await fixture.http.release();
    await Promise.allSettled([pending]);
  }
});
it('rolls back staged group and Identity SQL after original CSRF rotates at the real final-session await', async () => {
  const s = await fixture.seed();
  const before = await fixture.state.read(s);
  expect(await fixture.state.runtimeCsrfWritable()).toBe(false);
  const current = await fixture.page(s);
  await fixture.http.arm(s, 'final-csrf');
  const pending = fixture.http.put(s, 'groups', { ...paired(current), groupIds: [] });
  let released = false;
  try {
    expect(await fixture.http.marker('staged')).toMatchObject({ stage: 'business-audit' });
    await fixture.http.marker('consumer');
    await fixture.http.marker('paused');
    await fixture.state.csrf(s);
    await fixture.http.release();
    released = true;
    const response = await pending;
    expect(response.status).toBe(403);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe('ACCESS_DENIED');
    await fixture.http.marker('finished', 2);
    expect(await fixture.state.read(s)).toEqual(before);
    await fixture.state.csrf(s, true);
    expect((await fixture.groups(s, [])).status).toBe(200);
    expect(await fixture.state.read(s)).toMatchObject({
      identityIntents: 1,
      accessIntents: 1,
      audits: 1,
    });
    const finished = fixture.http.events.filter((event) => event.type === 'finished');
    expect(finished.map((event) => event.closed)).toEqual([true, true, true, true]);
  } finally {
    if (!released) await fixture.http.release();
    await Promise.allSettled([pending]);
  }
});
it('uses distinct closed discovery and main mutation intents without disabling final checks on self changes', async () => {
  const s = fixture.self(await fixture.seed({ actorOwner: false, targetOwner: true }));
  expect((await fixture.groups(s, [])).status).toBe(200);
  const prepared = fixture.http.events.filter((event) => event.type === 'prepared');
  await fixture.http.marker('finished', 2);
  const finished = fixture.http.events.filter((event) => event.type === 'finished');
  expect(prepared.map((event) => event.sequence)).toEqual([1, 2]);
  expect(finished.map((event) => event.sequence)).toEqual([1, 2]);
  expect(finished.map((event) => event.closed)).toEqual([true, true]);
  expect(await fixture.state.read(s)).toMatchObject({ identityVersion: '2', accessVersion: '8' });
});

it('copies mutable direct-service command arrays and raw headers before its first await', async () => {
  const s = await fixture.seed();
  const page = await fixture.page(s);
  expect(
    await fixture.http.immutable(s, {
      ...paired(page),
      groupIds: [fixture.group(s, 1)],
    }),
  ).toMatchObject({ status: 'found', groupIds: [fixture.group(s, 1)] });
  expect(await fixture.state.read(s)).toMatchObject({
    groups: [fixture.group(s, 1)],
    identityIntents: 1,
    accessIntents: 1,
    audits: 1,
  });
});
