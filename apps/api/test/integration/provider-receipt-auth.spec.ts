import { randomBytes } from 'node:crypto';
import { beforeAll, afterAll, afterEach, expect, it } from 'vitest';
import {
  openProviderReceiptFixture,
  type ProviderReceiptFixture,
} from '../fixtures/provider-receipt-fixture.js';
import { receiptBody, signReceipt } from '../fixtures/provider-receipt-wire.js';
let f: ProviderReceiptFixture;
beforeAll(async () => {
  f = await openProviderReceiptFixture();
});
beforeAll(async () => {
  await f.prepare();
});
beforeAll(async () => {
  await f.start();
});
beforeAll(async () => {
  await f.loginOwner();
});
beforeAll(async () => {
  await f.loginAdmin();
});
afterEach(async () => {
  await f.restore();
});
afterAll(async () => {
  await f.close();
});
it('PA01 signed scope returns actual epoch0 with no-store', async () => {
  await f.healthy();
});
it('PA02 signed receipt advances one watermark and one peer hint', async () => {
  const peer = '123456790';
  expect(await f.ok(signReceipt(f.key, receiptBody(peer)))).toEqual({
    operation: 'receipt',
    advanced: true,
  });
  expect(await f.effects.peer(f.key.tenantId, f.key.accountId, peer)).toEqual({
    watermarks: 1,
    hints: 1,
  });
});
it('PA03 unknown keyId denied without effects', async () => {
  await f.deny(signReceipt({ ...f.key, keyId: 'unknown' }));
});
it('PA04 wrong dedicated key material denied', async () => {
  await f.deny(signReceipt({ ...f.key, secret: randomBytes(32).toString('base64url') }));
});
it('PA05 keyId is part of MAC domain', async () => {
  const signed = signReceipt(f.key);
  signed.headers['x-messagebox-receipt-key-id'] = f.badBindingKey.keyId;
  await f.deny(signed);
});
it('PA06 signed body mutation denied', async () => {
  const signed = signReceipt(f.key);
  await f.deny({
    ...signed,
    body: Buffer.from(signed.body.toString().replace('123456789', '123456788')),
  });
});
it('PA07 stale signed timestamp denied', async () => {
  await f.deny(signReceipt(f.key, receiptBody(), String(Math.floor(Date.now() / 1000) - 301)));
});
it('PA08 future signed timestamp outside window denied', async () => {
  await f.deny(signReceipt(f.key, receiptBody(), String(Math.ceil(Date.now() / 1000) + 301)));
});
it('PA09 wrong receipt kind denied', async () => {
  await f.deny(signReceipt(f.key, { ...receiptBody(), receipt_kind: 'delivery' }));
});
it('PA10 inbox direction denied', async () => {
  await f.deny(signReceipt(f.key, { ...receiptBody(), direction: 'inbox' }));
});
it('PA11 non-private peer semantics denied', async () => {
  await f.deny(signReceipt(f.key, { ...receiptBody(), peer_kind: 'group' }));
});
it('PA12 non-Telegram provider denied', async () => {
  await f.deny(signReceipt(f.key, { ...receiptBody('123456789', 'scope'), provider: 'whatsapp' }));
});
it('PA13 signed stale account generation denied by current owner', async () => {
  await f.seed.account(f.key, 'generation');
  await f.deny(signReceipt(f.key), 404, 'RESOURCE_UNAVAILABLE');
});
it('PA14 fixed key account binding cannot select another actual native account', async () => {
  await f.deny(signReceipt(f.badBindingKey), 404, 'RESOURCE_UNAVAILABLE');
});
it('PA15 native connector/company/account/profile binding mismatch denied', async () => {
  for (const field of ['connectorId', 'companyId', 'nativeAccountId', 'profile'] as const) {
    await f.seed.binding(f.key, field);
    await f.deny(signReceipt(f.key), 404, 'RESOURCE_UNAVAILABLE');
    await f.seed.restore(f.key);
  }
});
it('PA16 credential reference mismatch denied', async () => {
  await f.seed.account(f.key, 'credential');
  await f.deny(signReceipt(f.key), 404, 'RESOURCE_UNAVAILABLE');
});
it('PA17 disabled account denied', async () => {
  await f.seed.account(f.key, 'disabled');
  await f.deny(signReceipt(f.key), 404, 'RESOURCE_UNAVAILABLE');
});
it('PA18 archived account denied', async () => {
  await f.seed.account(f.key, 'archived');
  await f.deny(signReceipt(f.key), 404, 'RESOURCE_UNAVAILABLE');
});
it('PA19 suspended workspace denied by actual provider admission', async () => {
  await f.seed.workspace(f.key, false);
  await f.deny(signReceipt(f.key), 404, 'RESOURCE_UNAVAILABLE');
});
it('PA20 missing workspace or account denied', async () => {
  await f.deny(signReceipt(f.missingKey), 404, 'RESOURCE_UNAVAILABLE');
  await f.deny(signReceipt(f.missingTenantKey), 404, 'RESOURCE_UNAVAILABLE');
});
it('PA21 arbitrary DTO is not an opaque issued authority', async () => {
  const before = await f.effects.snapshot();
  for (const mode of ['fake', 'copied'] as const)
    expect(await f.client.proof(mode, signReceipt(f.key))).toMatchObject({
      denied: true,
      code: 'AUTHENTICATION_REQUIRED',
    });
  expect(await f.effects.snapshot()).toEqual(before);
});
it('PA22 actual receipt proof cannot enter metadata purpose', async () => {
  const before = await f.effects.snapshot();
  expect(await f.client.proof('purpose', signReceipt(f.key))).toMatchObject({
    denied: true,
    code: 'AUTHENTICATION_REQUIRED',
  });
  expect(await f.effects.snapshot()).toEqual(before);
});
it('PA23 actual proof binds exact operation and complete lock plan', async () => {
  const before = await f.effects.snapshot();
  for (const mode of ['operation', 'locks'] as const)
    expect(await f.client.proof(mode, signReceipt(f.key))).toMatchObject({
      denied: true,
      code: 'AUTHENTICATION_REQUIRED',
    });
  expect(await f.effects.snapshot()).toEqual(before);
});
it('PA24 issued proof rejects another closed scope and naturally expires', async () => {
  const before = await f.effects.snapshot();
  expect(await f.client.proof('reuse', signReceipt(f.key))).toMatchObject({
    denied: true,
    code: 'AUTHENTICATION_REQUIRED',
  });
  const signed = signReceipt(f.key, receiptBody(), String(Math.floor(Date.now() / 1000) - 298));
  expect(await f.client.proof('expired', signed)).toMatchObject({
    denied: true,
    code: 'AUTHENTICATION_REQUIRED',
  });
  expect(f.client.providerEvents.some((e) => e.type === 'proof-issued')).toBe(true);
  expect(await f.effects.snapshot()).toEqual(before);
});
it('PA25 canonical signature and timestamp representations required', async () => {
  const current = String(Math.floor(Date.now() / 1000));
  for (const stamp of ['0' + current, current + '.0', Number(current).toExponential()])
    await f.deny(signReceipt(f.key, receiptBody(), stamp));
  for (const signature of ['short', '!'.repeat(43), 'A'.repeat(42) + 'B']) {
    const signed = signReceipt(f.key);
    signed.headers['x-messagebox-receipt-signature'] = signature;
    await f.deny(signed);
  }
});
it('PA26 signed scalar types canonical forms and bounds rejected', async () => {
  for (const change of [
    { peer_id: 123 },
    { peer_id: '01' },
    { peer_id: '9223372036854775808' },
    { max_message_id: '10' },
    { max_message_id: 0 },
    { max_message_id: 2147483648 },
    { account_generation: 0 },
    { account_generation: '01' },
    { account_generation: '9007199254740992' },
    { route_epoch: 0 },
    { route_epoch: '9007199254740992' },
    { event_id: '' },
    { event_id: 'x'.repeat(257) },
  ])
    await f.deny(signReceipt(f.key, { ...receiptBody(), ...change }));
});
