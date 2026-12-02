import { beforeAll, afterAll, beforeEach, afterEach, expect, it } from 'vitest';
import { MessageBoxProviderBoundaryResponse } from '@app/contracts';
import {
  openProviderReceiptFixture,
  type ProviderReceiptFixture,
} from '../fixtures/provider-receipt-fixture.js';
import { ProviderRaceSupport } from '../fixtures/provider-receipt-race-support.js';
import { providerLockWitness } from '../fixtures/provider-receipt-native-witness.js';
import type { ProviderRoute } from '../fixtures/provider-receipt-boundary.js';
let f: ProviderReceiptFixture;
let race: ProviderRaceSupport;
let c: ProviderRoute;
let sequence = 600;
beforeAll(async () => {
  f = await openProviderReceiptFixture();
});
beforeAll(async () => {
  await f.prepareN2();
});
beforeAll(async () => {
  await f.start();
});
beforeAll(async () => {
  await f.loginOwner();
});
beforeAll(async () => {
  await f.loginAdmin();
  race = new ProviderRaceSupport(f);
});
beforeEach(async () => {
  c = await race.boundary.route(String(++sequence));
});
afterEach(async () => {
  await race.finish();
});
afterAll(async () => {
  await f.close();
});

it('PN01 real concurrent larger then smaller receipts preserve maximum and exact hint', async () => {
  await race.pair(c, 20, 10);
});
it('PN02 real concurrent equal receipts advance only once', async () => {
  await race.pair(c, 20, 20);
});
it('PN03 real T20 wait revalidates generation and native binding after own state faults', async () => {
  await race.accountFence(c, 'generation');
  await race.accountFence(c, 'binding');
});
it('PN04 real T10 wait denies suspended workspace and holder truthfully rolls back', async () => {
  await race.tenantFence(c);
});
it('PN05 actual receipt commits before competing block then stale epoch is denied', async () => {
  await race.boundary.archive(c, true);
  const body = await race.boundary.command(c, 'block');
  await race.arm(c, 'receipt-pause');
  const from = f.client.providerEvents.length,
    receipt = race.receipt(c);
  const holder = await race.paused(from),
    block = race.start(race.boundary.request(c, body));
  try {
    await providerLockWitness(f, {
      route: c,
      rank: 10,
      holder,
      mode: 'shared',
      waitingMode: 'exclusive',
      from,
    });
  } finally {
    await f.client.releaseRace('owner');
  }
  await race.accepted(receipt, true);
  const response = await race.response(block);
  expect(response.status).toBe(200);
  expect(MessageBoxProviderBoundaryResponse.parse(await response.json()).applied).toEqual({
    epoch: 1,
    blocked: true,
  });
  await f.deny(race.storage.signed(c.peer), 404, 'RESOURCE_UNAVAILABLE');
});
it('PN06 actual reopen commits before waiting stale signed receipt is denied', async () => {
  await race.boundary.archive(c, true);
  await race.boundary.publish(c, await race.boundary.command(c, 'block'));
  await race.boundary.archive(c, false);
  const body = await race.boundary.command(c, 'reopen');
  await race.arm(c, 'boundary-pause');
  const from = f.client.providerEvents.length,
    reopen = race.start(race.boundary.request(c, body));
  const holder = await race.paused(from),
    receipt = race.receipt(c);
  try {
    await providerLockWitness(f, {
      route: c,
      rank: 10,
      holder,
      mode: 'exclusive',
      waitingMode: 'shared',
      from,
    });
  } finally {
    await f.client.releaseRace('owner');
  }
  const response = await race.response(reopen);
  expect(response.status).toBe(200);
  expect(MessageBoxProviderBoundaryResponse.parse(await response.json()).current).toEqual({
    epoch: 2,
    blocked: false,
  });
  await race.denied(receipt, 404, 'RESOURCE_UNAVAILABLE');
  expect(await race.storage.rows(c.peer)).toEqual([]);
});
it('PN07 actual route drift replans with four distinct fresh finished mutation intents', async () => {
  await race.boundary.archive(c, true);
  const body = await race.boundary.command(c, 'block'),
    nextPeer = c.peer + '9';
  await race.arm(c, 'discovery-pause');
  const from = f.client.providerEvents.length,
    request = race.start(race.boundary.request(c, body));
  try {
    expect((await race.paused(from)).stage).toBe('discovery-committed');
    await race.boundary.identity(c, {
      messenger: 'telegram',
      external_peer_id: nextPeer,
      username: null,
      phone: null,
    });
  } finally {
    await f.client.releaseRace('owner');
  }
  const response = await race.response(request);
  expect(response.status).toBe(200);
  const events = f.client.providerEvents.slice(from),
    scopes = events.filter((event) => event.type === 'intent-scope');
  expect(scopes.map((event) => event.stage)).toEqual([
    'provider-boundary:discover',
    'provider-boundary:publish',
    'provider-boundary:discover',
    'provider-boundary:publish',
  ]);
  expect(new Set(scopes.map((event) => event.ordinal)).size).toBe(4);
  expect(
    events.filter((event) => event.type === 'intent-prepared').map((event) => event.ordinal),
  ).toEqual(scopes.map((event) => event.ordinal));
  expect(
    events.filter((event) => event.type === 'intent-finished').map((event) => event.ordinal),
  ).toEqual(scopes.map((event) => event.ordinal));
  expect(scopes.flatMap((event) => event.resources ?? [])).toEqual([
    JSON.stringify([f.key.accountId, c.peer]),
    JSON.stringify([f.key.accountId, nextPeer]),
  ]);
  f.observations.push({ kind: 'fresh-intent-replan', events });
});
it('PN08 actual boundary lock wait revalidates revoked admin authority', async () => {
  await race.boundary.archive(c, true);
  const body = await race.boundary.command(c, 'block'),
    from = f.client.providerEvents.length;
  const holder = await f.client.holdRace('tenant', race.target(c));
  const before = await f.effects.snapshot(),
    request = race.start(race.boundary.request(c, body));
  try {
    await providerLockWitness(f, {
      route: c,
      rank: 10,
      holder,
      mode: 'exclusive',
      waitingMode: 'exclusive',
      from,
    });
    await f.access.database.admin.query(
      "UPDATE identity.memberships SET role='manager' WHERE tenant_id=$1 AND user_id=$2",
      [f.key.tenantId, f.administrator.actorId],
    );
    await f.client.releaseRace('holder');
    await race.denied(request, 403, 'ACCESS_DENIED');
    expect(await f.effects.snapshot()).toEqual(before);
    expect(await f.client.raceEvent('holder-done', from)).toMatchObject({ denied: false });
  } finally {
    await f.client.releaseRace('holder');
    await f.access.database.admin.query(
      "UPDATE identity.memberships SET role='tenant_admin' WHERE tenant_id=$1 AND user_id=$2",
      [f.key.tenantId, f.administrator.actorId],
    );
  }
});
it('PN09 materialized owning history SQL retains coherent old rows across receipt commit', async () => {
  const low = await race.boundary.message(c, c.peer + ':10'),
    high = await race.boundary.message(c, c.peer + ':20');
  await race.storage.advance(c.peer, 10);
  await race.arm(c, 'history-pause');
  const from = f.client.providerEvents.length,
    history = race.history(c);
  try {
    expect((await race.paused(from)).stage).toBe('history-materialized');
    await race.storage.advance(c.peer, 20);
  } finally {
    await f.client.releaseRace('owner');
  }
  const old = await race.page(history);
  expect(old.items.find((item) => item.id === low)).toMatchObject({
    provider_read: { state: 'read' },
  });
  expect(old.items.find((item) => item.id === high)).toMatchObject({ provider_read: null });
  const current = await race.boundary.history(c);
  expect(current.items.find((item) => item.id === high)).toMatchObject({
    provider_read: { state: 'read' },
  });
  f.observations.push({
    kind: 'after-real-SQL-before-presentation',
    old: old.items.map((item) => item.id),
    current: current.items.map((item) => item.id),
  });
});
it('PN10 actual history T10S fences real reopen of nonarchived route', async () => {
  const id = await race.boundary.message(c);
  await race.storage.advance(c.peer);
  await race.boundary.archive(c, true);
  await race.boundary.publish(c, await race.boundary.command(c, 'block'));
  await race.boundary.archive(c, false);
  const body = await race.boundary.command(c, 'reopen');
  await race.arm(c, 'history-pause');
  const from = f.client.providerEvents.length,
    history = race.history(c);
  const holder = await race.paused(from),
    reopen = race.start(race.boundary.request(c, body));
  try {
    await providerLockWitness(f, {
      route: c,
      rank: 10,
      holder,
      mode: 'shared',
      waitingMode: 'exclusive',
      from,
    });
  } finally {
    await f.client.releaseRace('owner');
  }
  expect((await race.page(history)).items.find((item) => item.id === id)).toMatchObject({
    provider_read: null,
  });
  const response = await race.response(reopen);
  expect(response.status).toBe(200);
  expect(MessageBoxProviderBoundaryResponse.parse(await response.json()).current).toEqual({
    epoch: 2,
    blocked: false,
  });
});
