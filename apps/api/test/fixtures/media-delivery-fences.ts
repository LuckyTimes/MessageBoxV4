import { it, expect } from 'vitest';
import type { AttachmentsFixture } from './media-delivery.js';
import type { AttachmentScenario } from './attachments.js';
import { uploaded, contentUrl, auth } from './media-delivery-matrix.js';

async function revoke(f: AttachmentsFixture, c: AttachmentScenario, path: string): Promise<void> {
  const response = await fetch(new URL('/api/v1/auth/logout', path), {
    method: 'POST',
    headers: { ...f.headers(c), 'content-type': 'application/json' },
    body: '{}',
  });
  if (response.status !== 200) throw new Error('Logout failed: ' + String(response.status));
}
async function reached(f: AttachmentsFixture, phase: string): Promise<void> {
  await expect
    .poll(() => f.deliveryControl({ action: 'delivery-reached', phase }), { timeout: 5000 })
    .toBe(true);
}
async function race(f: AttachmentsFixture, phase: string): Promise<void> {
  const value = await uploaded(f);
  await f.deliveryControl({ action: 'delivery-arm', phase });
  const pending = fetch(contentUrl(value.path), { headers: auth(value.context) });
  let failure: unknown;
  try {
    await reached(f, phase);
    await revoke(f, value.context, value.path);
  } catch (error) {
    failure = error;
  } finally {
    await f.deliveryControl({ action: 'delivery-release', phase });
  }
  const response = await pending;
  if (failure) throw new Error('Delivery race failed', { cause: failure });
  expect([401, 403]).toContain(response.status);
  expect(response.headers.get('content-disposition')).toBeNull();
  expect(response.headers.get('content-range')).toBeNull();
  const next = await fetch(contentUrl(value.path), {
    headers: { ...auth(value.context), range: 'bytes=0-0' },
  });
  expect(next.status).toBe(401);
}
export function registerDeliveryFences(get: () => AttachmentsFixture): void {
  registerChunkRevocation(get);
  it('committed logout before private read prevents publication and later ranges', async () => {
    await race(get(), 'read');
  }, 30000);
  it('committed logout before final transaction rejects prepared bytes', async () => {
    await race(get(), 'publish');
  }, 30000);
  it('client cancellation before publication releases pending request and permits another principal', async () => {
    const f = get();
    const value = await uploaded(f);
    await f.deliveryControl({ action: 'delivery-arm', phase: 'publish' });
    const abort = new AbortController();
    const pending = fetch(contentUrl(value.path), {
      headers: auth(value.context),
      signal: abort.signal,
    }).then(
      () => 'unexpected-response',
      () => 'cancelled',
    );
    try {
      await reached(f, 'publish');
      abort.abort();
      expect(await pending).toBe('cancelled');
    } finally {
      abort.abort();
      await f.deliveryControl({ action: 'delivery-release', phase: 'publish' });
      await pending;
    }
    const other = await uploaded(f);
    const response = await fetch(contentUrl(other.path), { headers: auth(other.context) });
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(other.bytes);
  }, 30000);
}

function registerChunkRevocation(get: () => AttachmentsFixture): void {
  it('committed logout after first chunk terminates the stream before remaining bytes', async () => {
    const f = get(),
      value = await uploaded(f);
    await f.deliveryControl({ action: 'delivery-arm', phase: 'after-chunk' });
    const response = await fetch(contentUrl(value.path), { headers: auth(value.context) });
    expect(response.status).toBe(200);
    const body = response.arrayBuffer();
    const outcome = body.then(
      () => 'complete',
      () => 'terminated',
    );
    try {
      await reached(f, 'after-chunk');
      await revoke(f, value.context, value.path);
    } finally {
      await f.deliveryControl({ action: 'delivery-release', phase: 'after-chunk' });
    }
    expect(await outcome).toBe('terminated');
    const next = await fetch(contentUrl(value.path), {
      headers: { ...auth(value.context), range: 'bytes=65536-' },
    });
    expect(next.status).toBe(401);
  }, 30000);
}
