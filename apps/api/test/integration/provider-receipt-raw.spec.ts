import { beforeAll, afterAll, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import {
  openProviderReceiptFixture,
  type ProviderReceiptFixture,
} from '../fixtures/provider-receipt-fixture.js';
import { rawReceipt, type RawInput } from '../fixtures/provider-receipt-raw.js';
import {
  receiptBody,
  receiptPath,
  signReceipt,
  type SignedReceipt,
} from '../fixtures/provider-receipt-wire.js';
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
afterAll(async () => {
  await f.close();
});
function headers(signed: SignedReceipt): string[] {
  return Object.entries(signed.headers).map(([name, value]) => name + ': ' + value);
}
async function denied(
  signed: SignedReceipt,
  input: RawInput = {},
  transport = false,
): Promise<void> {
  const before = await f.effects.snapshot();
  const response = await rawReceipt(f.client.base, signed, input);
  expect(transport ? [400, 401] : [401]).toContain(response.status);
  if (response.status === 401)
    expect(MessageBoxApiError.parse(JSON.parse(response.text)).error.code).toBe(
      'AUTHENTICATION_REQUIRED',
    );
  expect(response.elapsed).toBeLessThan(3500);
  expect(await f.effects.snapshot()).toEqual(before);
  await f.healthy();
  f.observations.push({ kind: 'raw', status: response.status, elapsed: response.elapsed });
}
it('PR01 duplicate signature header rejected', async () => {
  const s = signReceipt(f.key);
  await denied(s, {
    headers: [
      ...headers(s),
      'x-messagebox-receipt-signature: ' + String(s.headers['x-messagebox-receipt-signature']),
    ],
  });
});
it('PR02 duplicate keyId and timestamp headers rejected', async () => {
  for (const name of ['x-messagebox-receipt-key-id', 'x-messagebox-receipt-timestamp']) {
    const s = signReceipt(f.key);
    await denied(s, { headers: [...headers(s), name + ': ' + String(s.headers[name])] });
  }
});
it('PR03 duplicate JSON key rejected despite valid body MAC', async () => {
  const body = JSON.stringify(receiptBody()).replace('"version":1', '"version":1,"version":1');
  await denied(signReceipt(f.key, Buffer.from(body)));
});
it('PR04 noncanonical JSON whitespace and ordering rejected', async () => {
  const input = receiptBody();
  await denied(signReceipt(f.key, Buffer.from(JSON.stringify(input, null, 1))));
  await denied(
    signReceipt(
      f.key,
      Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(input).reverse()))),
    ),
  );
});
it('PR05 malformed UTF8 rejected without decoder replacement', async () => {
  await denied(signReceipt(f.key, Buffer.from([0xc3, 0x28])));
});
it('PR06 unknown JSON property rejected', async () => {
  await denied(signReceipt(f.key, { ...receiptBody(), unexpected: true }));
});
it('PR07 query suffix rejected', async () => {
  await denied(signReceipt(f.key), { path: receiptPath + '?extra=1' });
});
it('PR08 Express case variant intercepted and rejected', async () => {
  await denied(signReceipt(f.key), { path: receiptPath.toUpperCase() });
});
it('PR09 Express trailing slash variant intercepted and rejected', async () => {
  await denied(signReceipt(f.key), { path: receiptPath + '/' });
});
it('PR10 content encoding rejected before inflation', async () => {
  const s = signReceipt(f.key);
  await denied(s, { headers: [...headers(s), 'content-encoding: gzip'] });
});
it('PR11 transfer encoding rejected at transport or raw envelope', async () => {
  const s = signReceipt(f.key);
  await denied(s, { headers: [...headers(s), 'transfer-encoding: chunked'] }, true);
});
it('PR12 missing noncanonical or duplicate content length rejected', async () => {
  const s = signReceipt(f.key),
    without = headers(s).filter((h) => !h.startsWith('content-length:'));
  await denied(s, { headers: without }, true);
  await denied(s, { headers: [...without, 'content-length: 0' + String(s.body.length)] }, true);
  await denied(s, { headers: [...headers(s), 'content-length: ' + String(s.body.length)] }, true);
});
it('PR13 declared body beyond16384 rejected before buffering', async () => {
  const s = signReceipt(f.key);
  await denied(s, {
    headers: headers(s).map((h) => (h.startsWith('content-length:') ? 'content-length: 16385' : h)),
    body: Buffer.alloc(0),
  });
});
it('PR14 actual body framing mismatch rejects without provider effects', async () => {
  const s = signReceipt(f.key);
  await denied(
    s,
    {
      headers: headers(s).map((h) =>
        h.startsWith('content-length:') ? 'content-length: ' + String(s.body.length - 1) : h,
      ),
    },
    true,
  );
});
it('PR15 incomplete body reaches bounded1000ms capture rejection', async () => {
  const s = signReceipt(f.key),
    before = await f.effects.snapshot();
  const response = await rawReceipt(f.client.base, s, { mode: 'incomplete' });
  expect(response.status).toBe(401);
  expect(response.elapsed).toBeGreaterThanOrEqual(900);
  expect(response.elapsed).toBeLessThan(2500);
  expect(await f.effects.snapshot()).toEqual(before);
  await f.healthy();
  f.observations.push({ kind: 'incomplete', status: response.status, elapsed: response.elapsed });
});
it('PR16 aborted incoming stream leaves no effects and healthy server', async () => {
  const s = signReceipt(f.key),
    before = await f.effects.snapshot();
  const response = await rawReceipt(f.client.base, s, { mode: 'abort' });
  expect(response.closed).toBe(true);
  expect(response.elapsed).toBeLessThan(3500);
  expect(await f.effects.snapshot()).toEqual(before);
  await f.healthy();
});
it('PR18 valid raw bytes survive parser ordering and authenticate', async () => {
  const peer = '123456799',
    s = signReceipt(f.key, receiptBody(peer));
  const response = await rawReceipt(f.client.base, s);
  expect(response.status).toBe(200);
  expect(JSON.parse(response.text)).toEqual({ operation: 'receipt', advanced: true });
  expect(await f.effects.peer(f.key.tenantId, f.key.accountId, peer)).toEqual({
    watermarks: 1,
    hints: 1,
  });
  await f.healthy();
});
