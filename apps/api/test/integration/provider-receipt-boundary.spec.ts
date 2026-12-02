import { beforeAll, afterAll, beforeEach, expect, it } from 'vitest';
import {
  openProviderReceiptFixture,
  type ProviderReceiptFixture,
} from '../fixtures/provider-receipt-fixture.js';
import { ProviderReceiptStorage } from '../fixtures/provider-receipt-storage-support.js';
import { ProviderBoundarySupport } from '../fixtures/provider-receipt-boundary.js';
import { MessageBoxTenantAuditResponse } from '@app/contracts';
import type { ProviderRoute } from '../fixtures/provider-receipt-boundary.js';
let f: ProviderReceiptFixture;
let storage: ProviderReceiptStorage;
let boundary: ProviderBoundarySupport;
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
  storage = new ProviderReceiptStorage(f);
  boundary = new ProviderBoundarySupport(f);
});
afterAll(async () => {
  await f.close();
});

let c: ProviderRoute;
let sequence = 300;
beforeEach(async () => {
  c = await boundary.route(String(++sequence));
});
it('PB01 actual admin blocks archived owning route and stages one audit', async () => {
  await boundary.archive(c, true);
  const result = await boundary.publish(c, await boundary.command(c, 'block'));
  expect(result).toMatchObject({
    replayed: false,
    applied: { epoch: 1, blocked: true },
    current: { epoch: 1, blocked: true },
  });
  const rows = await f.access.database.admin.query(
    "SELECT count(*)::int AS count FROM audit.events WHERE tenant_id=$1 AND entity_id=$2 AND action='provider_read.boundary_block'",
    [f.key.tenantId, c.subject.id],
  );
  expect(rows.rows[0]).toEqual({ count: 1 });
});
it('PB02 actual admin reopens nonarchived route with incremented epoch', async () => {
  const result = await boundary.cycle(c);
  expect(result.reopened).toMatchObject({
    replayed: false,
    applied: { epoch: 2, blocked: false },
    current: { epoch: 2, blocked: false },
  });
});
it('PB03 block nonarchived route denied without effects', async () => {
  await boundary.deny(c, await boundary.command(c, 'block'), 404, 'RESOURCE_UNAVAILABLE');
});
it('PB04 reopen archived or disabled account denied without effects', async () => {
  await boundary.archive(c, true);
  await boundary.deny(c, await boundary.command(c, 'reopen'), 404, 'RESOURCE_UNAVAILABLE');
  await boundary.archive(c, false);
  try {
    await f.seed.account(f.key, 'disabled');
    await boundary.deny(c, await boundary.command(c, 'reopen'), 404, 'RESOURCE_UNAVAILABLE');
  } finally {
    await f.restore();
  }
});
it('PB05 stale subject version denied', async () => {
  await boundary.archive(c, true);
  const body = await boundary.command(c, 'block');
  await boundary.deny(
    c,
    { ...body, expected_subject_version: body.expected_subject_version + 1 },
    409,
    'VERSION_CONFLICT',
  );
});
it('PB06 stale dialog account generation and epoch denied', async () => {
  await boundary.archive(c, true);
  const body = await boundary.command(c, 'block');
  await boundary.deny(
    c,
    { ...body, expected_dialog_generation: body.expected_dialog_generation + 1 },
    409,
    'GENERATION_CONFLICT',
  );
  await boundary.deny(
    c,
    { ...body, expected_account_generation: body.expected_account_generation + 1 },
    409,
    'VERSION_CONFLICT',
  );
  await boundary.deny(c, { ...body, expected_epoch: 1 }, 409, 'VERSION_CONFLICT');
});
it('PB07 same command replay returns original applied and current without effects', async () => {
  await boundary.archive(c, true);
  const body = await boundary.command(c, 'block');
  const first = await boundary.publish(c, body),
    before = await f.effects.snapshot();
  expect(await boundary.publish(c, body)).toEqual({ ...first, replayed: true });
  expect(await f.effects.snapshot()).toEqual(before);
});
it('PB08 old command replay after intervening reopen returns historical and current distinct', async () => {
  const { block, applied } = await boundary.cycle(c),
    before = await f.effects.snapshot();
  expect(await boundary.publish(c, block)).toEqual({
    ...applied,
    replayed: true,
    current: { epoch: 2, blocked: false },
  });
  expect(await f.effects.snapshot()).toEqual(before);
});
it('PB09 old command key with changed digest denied after intervening commands', async () => {
  const { block } = await boundary.cycle(c);
  await boundary.deny(c, { ...block, expected_epoch: 2 }, 409, 'IDEMPOTENCY_CONFLICT');
});
it('PB10 fresh admin revoke denies old command replay', async () => {
  const { block } = await boundary.cycle(c);
  try {
    await f.access.database.admin.query(
      "UPDATE identity.memberships SET role='manager' WHERE tenant_id=$1 AND user_id=$2",
      [f.key.tenantId, f.administrator.actorId],
    );
    await boundary.deny(c, block, 403, 'ACCESS_DENIED');
  } finally {
    await f.access.database.admin.query(
      "UPDATE identity.memberships SET role='tenant_admin' WHERE tenant_id=$1 AND user_id=$2",
      [f.key.tenantId, f.administrator.actorId],
    );
  }
});
it('PB11 foreign subject and foreign account route denied', async () => {
  const foreign = f.seed.foreign;
  if (!foreign) throw Error('Foreign own scenario absent');
  const other = await boundary.route('391', foreign);
  await boundary.archive(other, true);
  await boundary.deny(other, await boundary.command(other, 'block'), 404, 'RESOURCE_UNAVAILABLE');
  await boundary.archive(c, true);
  await f.access.database.admin.query(
    'UPDATE messaging.conversations SET account_id=$3 WHERE tenant_id=$1 AND subject_id=$2',
    [f.key.tenantId, c.subject.id, f.foreignKey.accountId],
  );
  await boundary.deny(
    c,
    {
      command_id: crypto.randomUUID(),
      operation: 'block',
      expected_subject_version: 0,
      expected_dialog_generation: 7,
      expected_account_generation: 0,
      expected_epoch: 0,
    },
    404,
    'RESOURCE_UNAVAILABLE',
  );
});
it('PB12 opaque conversation externalId cannot replace Telegram identity peer', async () => {
  await boundary.archive(c, true);
  await boundary.identity(c, {
    messenger: 'telegram',
    external_peer_id: f.seed.history.route(c.subject).id,
    username: null,
    phone: null,
  });
  await boundary.deny(c, await boundary.command(c, 'block'), 404, 'RESOURCE_UNAVAILABLE');
});
it('PB13 previously signed receipt denied after block reopen unchanged account generation', async () => {
  const signed = storage.signed(c.peer);
  await boundary.cycle(c);
  await f.deny(signed, 404, 'RESOURCE_UNAVAILABLE');
});
it('PB14 actually issued preblock proof denied by current epoch after reopen', async () => {
  await f.client.holdProof(storage.signed(c.peer));
  await boundary.cycle(c);
  const before = await f.effects.snapshot();
  expect(await f.client.runHeldProof()).toEqual({
    type: 'held-result',
    denied: true,
    code: 'RESOURCE_UNAVAILABLE',
  });
  expect(await f.effects.snapshot()).toEqual(before);
});
it('PB15 maximum epoch denies overflow without effects', async () => {
  await storage.boundary(c.peer, Number.MAX_SAFE_INTEGER);
  await boundary.archive(c, true);
  await boundary.deny(c, await boundary.command(c, 'block'), 409, 'VERSION_EXHAUSTED');
});
it('PB16 real admin audit HTTP schema exposes both boundary actions', async () => {
  await boundary.cycle(c);
  const response = await fetch(f.client.base + '/api/v1/tenant-admin/events?limit=50', {
    headers: boundary.headers(),
    signal: AbortSignal.timeout(3500),
  });
  expect(response.status).toBe(200);
  const events = MessageBoxTenantAuditResponse.parse(await response.json()).items.filter(
    (item) => item.entityId === c.subject.id,
  );
  expect(events.map((item) => item.action).sort()).toEqual([
    'provider_read.boundary_block',
    'provider_read.boundary_reopen',
  ]);
});
