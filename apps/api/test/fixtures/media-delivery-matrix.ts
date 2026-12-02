import { unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { attachmentJournal } from './media-delivery-http.js';
import { it, expect } from 'vitest';
import { createHash, randomUUID } from 'node:crypto';
import type { AttachmentScenario } from './attachments.js';
import type { AttachmentsFixture } from './media-delivery.js';
import { MediaDeliveryStateResponse, type AttachmentUploadResponse } from '@app/contracts';

export async function uploaded(f: AttachmentsFixture): Promise<{
  context: AttachmentScenario;
  bytes: Uint8Array;
  row: AttachmentUploadResponse;
  path: string;
}> {
  const context = await f.seed();
  const bytes = Uint8Array.from({ length: 131073 }, (_, index) => 65 + (index % 26));
  const response = await f.upload(context, { bytes });
  const row = await f.result(response);
  const origin = new URL(response.url).origin;
  const path = origin + '/api/v1/subjects/' + context.subjectId + '/attachments/' + row.id;
  return { context, bytes, row, path };
}
export function contentUrl(path: string, messageId?: string): string {
  return path + '/content?dialog_generation=0' + (messageId ? '&message_id=' + messageId : '');
}
export function auth(c: AttachmentScenario): Record<string, string> {
  return { cookie: 'mb_session=' + c.auth.cookie };
}
export function registerDeliveryMatrix(get: () => AttachmentsFixture): void {
  registerFullDelivery(get);
  registerDeniedDelivery(get);
  registerStateDelivery(get);
}

function registerFullDelivery(get: () => AttachmentsFixture): void {
  it('GET reads exact uploaded bytes privately and HEAD never writes a body', async () => {
    const f = get();
    const value = await uploaded(f);
    const full = await fetch(contentUrl(value.path), { headers: auth(value.context) });
    const received = new Uint8Array(await full.arrayBuffer());
    expect(full.status).toBe(200);
    expect(createHash('sha256').update(received).digest('hex')).toBe(value.row.sha256);
    expect(full.headers.get('cache-control')).toBe('no-store');
    expect(full.headers.get('x-content-type-options')).toBe('nosniff');
    expect(full.headers.get('content-disposition')).toMatch(/^attachment;/u);
    expect(full.headers.get('etag')).toBeNull();
    const head = await fetch(contentUrl(value.path), {
      method: 'HEAD',
      headers: { ...auth(value.context), range: 'bytes=0-0' },
    });
    expect(head.status).toBe(200);
    expect(head.headers.get('content-length')).toBe(String(value.bytes.length));
    expect((await head.arrayBuffer()).byteLength).toBe(0);
  }, 30000);
  it('Range returns exact suffix and ignores unsupported If-Range validators', async () => {
    const value = await uploaded(get());
    const response = await fetch(contentUrl(value.path), {
      headers: { ...auth(value.context), range: 'bytes=-3' },
    });
    expect(response.status).toBe(206);
    expect(response.headers.get('content-range')).toBe('bytes 131070-131072/131073');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(value.bytes.slice(-3));
    const full = await fetch(contentUrl(value.path), {
      headers: { ...auth(value.context), range: 'bytes=0-0', 'if-range': '"unknown"' },
    });
    expect(full.status).toBe(200);
    expect((await full.arrayBuffer()).byteLength).toBe(value.bytes.length);
  }, 30000);
}

function registerDeniedDelivery(get: () => AttachmentsFixture): void {
  it('authorized malformed Range returns416 but foreign IDs disclose no size or state', async () => {
    const f = get();
    const value = await uploaded(f);
    const other = await f.seed();
    const bad = await fetch(contentUrl(value.path), {
      headers: { ...auth(value.context), range: 'bytes=0-1,3-4' },
    });
    expect(bad.status).toBe(416);
    expect(bad.headers.get('content-range')).toBe('bytes */131073');
    const foreign = await fetch(contentUrl(value.path), {
      headers: { ...auth(other), range: 'bytes=0-1,3-4' },
    });
    expect(foreign.status).toBe(404);
    expect(foreign.headers.get('content-range')).toBeNull();
    expect(foreign.headers.get('content-disposition')).toBeNull();
    const state = await fetch(value.path + '?dialog_generation=0', { headers: auth(other) });
    expect(state.status).toBe(404);
  }, 30000);
  it('metadata reveals available only after own subject authorization', async () => {
    const value = await uploaded(get());
    const response = await fetch(value.path + '?dialog_generation=0', {
      headers: auth(value.context),
    });
    expect(response.status).toBe(200);
    expect(MediaDeliveryStateResponse.parse(await response.json())).toEqual({
      id: value.row.id,
      state: 'available',
      retry_at: null,
    });
  }, 30000);
}

function registerStateDelivery(get: () => AttachmentsFixture): void {
  it('wrong bearer never falls back to cookie and nested selectors are rejected', async () => {
    const value = await uploaded(get());
    const bearer = await fetch(contentUrl(value.path), {
      headers: { ...auth(value.context), authorization: 'Bearer synthetic-invalid' },
    });
    expect(bearer.status).toBe(403);
    expect(bearer.headers.get('content-disposition')).toBeNull();
    const nested = await fetch(contentUrl(value.path) + '&message_id[foreign]=x', {
      headers: auth(value.context),
    });
    expect(nested.status).toBe(400);
    const duplicate = await fetch(contentUrl(value.path) + '&dialog_generation=0', {
      headers: auth(value.context),
    });
    expect(duplicate.status).toBe(400);
  }, 30000);
  it('subject generation changes deny an old content request', async () => {
    const value = await uploaded(get());
    const response = await fetch(contentUrl(value.path).replace('generation=0', 'generation=1'), {
      headers: auth(value.context),
    });
    expect(response.status).toBe(404);
    expect(response.headers.get('content-range')).toBeNull();
  }, 30000);
}

export function registerDeliveryAssociations(get: () => AttachmentsFixture): void {
  it('attached upload requires its exact authorized message and preserves full bytes', async () => {
    const f = get();
    const value = await uploaded(f);
    const linked = await f.result(await f.associate(value.context, value.row.id));
    expect(linked.message_id).toBe(value.context.messageId);
    const valid = await fetch(contentUrl(value.path, value.context.messageId), {
      headers: auth(value.context),
    });
    expect(valid.status).toBe(200);
    expect(new Uint8Array(await valid.arrayBuffer())).toEqual(value.bytes);
    const noMessage = await fetch(contentUrl(value.path), { headers: auth(value.context) });
    expect(noMessage.status).toBe(404);
    const other = await f.seed();
    const wrong = await fetch(contentUrl(value.path, other.messageId), {
      headers: auth(value.context),
    });
    expect(wrong.status).toBe(404);
    expect(wrong.headers.get('content-range')).toBeNull();
  }, 30000);
  it('missing private file is503 and never a successful partial representation', async () => {
    const f = get();
    const value = await uploaded(f);
    const row = await f.workflows.run(value.context, false, (scope) =>
      f.workflows.media.find(
        scope,
        {
          tenantId: value.context.auth.tenantId,
          uploaderId: value.context.auth.actorId,
          subjectId: value.context.subjectId,
          sessionId: value.context.sessionId,
          generation: 0,
          assignmentVersion: 0,
        },
        value.row.id,
      ),
    );
    const path = join(
      f.storage.root,
      row.tenantId,
      createHash('sha256').update(row.storageKey).digest('hex'),
    );
    await unlink(path);
    const response = await fetch(contentUrl(value.path), { headers: auth(value.context) });
    expect(response.status).toBe(503);
    expect(response.headers.get('content-range')).toBeNull();
    expect(response.headers.get('content-disposition')).toBeNull();
  }, 30000);
}
export function registerDeliveryStates(get: () => AttachmentsFixture): void {
  it('pending failed and protected descriptors remain distinct without bytes', async () => {
    const f = get();
    const value = await uploaded(f);
    const descriptor = await f.workflows.descriptor(value.context);
    const path = value.path.replace(value.row.id, descriptor.target.id);
    const query = '?dialog_generation=0&message_id=' + value.context.messageId;
    const pending = await fetch(path + query, { headers: auth(value.context) });
    expect(MediaDeliveryStateResponse.parse(await pending.json()).state).toBe('pending');
    const content = await fetch(contentUrl(path, value.context.messageId), {
      headers: auth(value.context),
    });
    expect(content.status).toBe(404);
    const retryAt = '2099-01-01T00:00:00.000Z';
    await f.workflows.metadata(value.context, (scope) =>
      f.workflows.availability.fail(scope, {
        target: descriptor.target,
        jobId: descriptor.metadata.jobId,
        retryAt,
      }),
    );
    const failed = await fetch(path + query, { headers: auth(value.context) });
    expect(MediaDeliveryStateResponse.parse(await failed.json())).toEqual({
      id: descriptor.target.id,
      state: 'failed',
      retry_at: retryAt,
    });
    const blockedContext = await f.seed();
    const blocked = await f.workflows.descriptor(blockedContext, true);
    const blockedPath = new URL(
      '/api/v1/subjects/' + blockedContext.subjectId + '/attachments/' + blocked.target.id,
      value.path,
    );
    const denied = await fetch(
      blockedPath.href + '?dialog_generation=0&message_id=' + blockedContext.messageId,
      {
        headers: auth(blockedContext),
      },
    );
    expect(denied.status).toBe(404);
  }, 30000);
  registerIncomingMedia(get);
}
function registerIncomingMedia(get: () => AttachmentsFixture): void {
  it.each([
    ['image/png', [137, 80, 78, 71, 13, 10, 26, 10]],
    ['video/webm', [26, 69, 223, 163]],
    ['audio/ogg', [79, 103, 103, 83]],
    ['application/pdf', [37, 80, 68, 70, 45]],
  ] as const)(
    'durable descriptor serves real private %s bytes after completion',
    async (mime, signature) => {
      const f = get();
      const value = await uploaded(f);
      const descriptor = await f.workflows.descriptor(value.context);
      const bytes = Uint8Array.from([...signature, 1, 2, 3, 4]);
      const input = {
        target: descriptor.target,
        jobId: descriptor.metadata.jobId,
        storageKey: randomUUID(),
        bytes,
      };
      const key = 'descriptor:' + descriptor.target.id + ':' + input.storageKey;
      attachmentJournal({
        kind: 'before-private-file',
        tenantId: value.context.auth.tenantId,
        id: descriptor.target.id,
        path: join(
          f.storage.root,
          value.context.auth.tenantId,
          createHash('sha256').update(key).digest('hex'),
        ),
      });
      await f.workflows.metadata(value.context, (scope) =>
        f.workflows.availability.prepareContent(scope, input),
      );
      await f.workflows.metadata(value.context, (scope) =>
        f.workflows.availability.complete(scope, input),
      );
      const response = await fetch(
        contentUrl(value.path.replace(value.row.id, descriptor.target.id), value.context.messageId),
        { headers: auth(value.context) },
      );
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe(mime);
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
    },
    30000,
  );
}
