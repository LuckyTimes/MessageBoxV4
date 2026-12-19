import { createHash, randomUUID } from 'node:crypto';
import { projectAttachmentEcho, type AttachmentEchoCandidate } from '#modules/media';
import { AttachmentHttpProcess } from '../fixtures/media-delivery-http.js';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAttachmentsFixture, type AttachmentsFixture } from '../fixtures/media-delivery.js';
import { auth, contentUrl, uploaded } from '../fixtures/media-delivery-matrix.js';

let fixture: AttachmentsFixture;
let closeFixture: (() => Promise<void>) | undefined;
beforeAll(async () => {
  fixture = await openAttachmentsFixture();
  closeFixture = () => fixture.close();
}, 90000);
afterAll(async () => {
  await closeFixture?.();
}, 90000);

it('preserves the exact document digest and refuses one more byte without a second upload', async () => {
  const owner = await fixture.seed();
  const bytes = Buffer.alloc(52_428_800, 255);
  const mime = 'application/octet-stream';
  const expected = createHash('sha256').update(bytes).digest('hex');

  const accepted = await fixture.result(await fixture.upload(owner, { bytes, mime }));
  const oversized = await fixture.upload(owner, {
    bytes: Buffer.concat([bytes, Buffer.of(255)]),
    mime,
  });

  expect(accepted.bytes).toBe(bytes.length);
  expect(accepted.sha256).toBe(expected);
  expect(oversized.status).toBe(422);
  expect(await fixture.states(owner)).toEqual(['uploaded']);
  expect(await fixture.storage.hashes()).toContain(expected);
}, 90000);

it('rejects a mislabeled document without writing bytes', async () => {
  const owner = await fixture.seed();
  const before = await fixture.storage.hashes();

  const denied = await fixture.upload(owner, { mime: 'application/pdf' });

  expect(denied.status).toBe(422);
  expect(await fixture.states(owner)).toEqual([]);
  expect(await fixture.storage.hashes()).toEqual(before);
}, 90000);

it('replays one pending upload and one attachment only within the original authority', async () => {
  const owner = await fixture.seed();
  const foreign = await fixture.seed();
  const control = fixture.control(owner);
  const key = randomUUID();
  const original = await fixture.upload(owner, { control });
  const first = await fixture.result(original);
  const url = contentUrl(original.url + '/' + first.id);

  const again = await fixture.result(await fixture.upload(owner, { control }));
  const conflict = await fixture.upload(owner, { control, bytes: Buffer.from('other') });
  const hidden = await fetch(url, { headers: { ...auth(foreign), range: 'bytes=0-1' } });
  const attached = await fixture.result(await fixture.associate(owner, first.id, key));
  const replay = await fixture.result(await fixture.associate(owner, first.id, key));

  expect(again).toEqual(first);
  expect(conflict.status).toBe(409);
  expect(hidden.status).toBe(404);
  expect(hidden.headers.get('content-disposition')).toBeNull();
  expect(hidden.headers.get('content-range')).toBeNull();
  expect(attached.message_id).toBe(owner.messageId);
  expect(attached.attachment_id).toBeTruthy();
  expect(replay.attachment_id).toBe(attached.attachment_id);
  expect(await fixture.states(owner)).toHaveLength(1);
  expect(await fixture.states(foreign)).toEqual([]);
  expect(await fixture.baseFixture.effects(owner)).toBe(0);
}, 90000);

it('denies a held range and both retries after logout while the other tenant keeps its own bytes', async () => {
  const a = await uploaded(fixture);
  const b = await uploaded(fixture);
  const url = contentUrl(a.path);
  const headers = { ...auth(a.context), range: 'bytes=0-7' };
  const first = await fetch(url, { headers });
  expect(first.status).toBe(206);
  expect(first.headers.get('content-disposition')).toMatch(/^attachment;/u);
  expect(first.headers.get('x-content-type-options')).toBe('nosniff');
  expect(first.headers.get('content-range')).toBe('bytes 0-7/131073');
  expect(new Uint8Array(await first.arrayBuffer())).toEqual(a.bytes.slice(0, 8));
  await fixture.deliveryControl({ action: 'delivery-arm', phase: 'publish' });
  const held = fetch(url, { headers });

  try {
    await expect
      .poll(() => fixture.deliveryControl({ action: 'delivery-reached', phase: 'publish' }), {
        timeout: 5000,
      })
      .toBe(true);
    const logout = await fetch(new URL('/api/v1/auth/logout', url), {
      method: 'POST',
      headers: { ...fixture.headers(a.context), 'content-type': 'application/json' },
      body: '{}',
    });
    expect(logout.status).toBe(200);
  } finally {
    await fixture.deliveryControl({ action: 'delivery-release', phase: 'publish' });
  }

  const late = await held;
  expect([401, 403]).toContain(late.status);
  expect(late.headers.get('content-disposition')).toBeNull();
  expect(late.headers.get('content-range')).toBeNull();
  expect(late.headers.get('cache-control')).toBe('no-store');
  expect((await fetch(url, { headers })).status).toBe(401);
  expect((await fetch(url, { headers: auth(b.context) })).status).toBe(404);
  const other = await fetch(contentUrl(b.path), { headers: auth(b.context) });
  expect(other.status).toBe(200);
  expect(
    createHash('sha256')
      .update(new Uint8Array(await other.arrayBuffer()))
      .digest('hex'),
  ).toBe(b.row.sha256);
}, 90000);

const provenance = {
  generation: 0,
  sourceAt: '2026-01-02T00:00:00.000Z',
  cutoffAt: '2026-01-01T00:00:00.000Z',
  protected: false,
  viewOnce: false,
  control: false,
  tombstone: false,
};

function assertEchoProjection(
  local: AttachmentEchoCandidate,
  remote: AttachmentEchoCandidate,
): void {
  const waiting = { ...local, acceptedProviderMessageId: null };
  const lost = { ...local, available: false };
  const unproven = { ...remote, providerMessageId: 'other' };
  const ambiguous = [local, remote, { ...remote, id: randomUUID() }];
  expect(projectAttachmentEcho([remote, waiting])).toEqual([remote, waiting]);
  expect(projectAttachmentEcho([remote, local])).toEqual([local]);
  expect(projectAttachmentEcho([local, remote])).toEqual([local]);
  expect(projectAttachmentEcho([lost, remote])).toEqual([lost, remote]);
  expect(projectAttachmentEcho([local, unproven])).toEqual([local, unproven]);
  expect(projectAttachmentEcho(ambiguous)).toEqual(ambiguous);
  expect(projectAttachmentEcho([local, remote, remote])).toEqual([local, remote, remote]);
}

it('keeps the uploaded file and its durable MAX echo on one message through replay', async () => {
  const { context, row, path } = await uploaded(fixture);
  const key = randomUUID();
  const attach = () =>
    fixture.associate(context, row.id, key).then((response) => fixture.result(response));
  const linked = await attach();
  if (!linked.attachment_id || linked.message_id !== context.messageId)
    throw new Error('Unbound upload');
  const target = {
    id: linked.attachment_id,
    subjectId: context.subjectId,
    messageId: context.messageId,
    generation: 0,
  };
  const { availability } = fixture.workflows;
  const job = await fixture.workflows.metadata(context, (scope) =>
    availability.initialize(scope, { target, unsupported: false, provenance }),
  );
  const bytes = Buffer.from('synthetic MAX remote copy');
  const input = { target, jobId: job.jobId, storageKey: randomUUID(), bytes };
  await fixture.workflows.metadata(context, (scope) => availability.prepareContent(scope, input));
  const complete = () =>
    fixture.workflows.metadata(context, (scope) => availability.complete(scope, input));
  const original = await complete();
  const stored = await fixture.storage.hashes();
  const identity = {
    provider: 'max',
    available: true,
    canonicalOutboundId: context.messageId,
  } as const;
  const providerId = 'synthetic-receipt';
  assertEchoProjection(
    {
      ...identity,
      origin: 'local',
      id: row.id,
      acceptedProviderMessageId: providerId,
      providerMessageId: null,
    },
    {
      ...identity,
      origin: 'remote',
      id: target.id,
      acceptedProviderMessageId: null,
      providerMessageId: providerId,
    },
  );

  expect(await attach()).toEqual(linked);
  expect(await complete()).toEqual(original);
  const remote = await fixture.workflows.metadata(context, (scope) =>
    availability.read(scope, target),
  );
  expect(remote.id).toBe(target.id);
  expect(remote.sha256).toBe(createHash('sha256').update(bytes).digest('hex'));
  expect(Buffer.from(remote.bytes)).toEqual(bytes);
  const local = await fetch(contentUrl(path, context.messageId), { headers: auth(context) });
  expect(local.status).toBe(200);
  expect(
    createHash('sha256')
      .update(new Uint8Array(await local.arrayBuffer()))
      .digest('hex'),
  ).toBe(row.sha256);
  expect(stored).toEqual(expect.arrayContaining([row.sha256, remote.sha256]));
  expect(await fixture.storage.hashes()).toEqual(stored);
  expect(await fixture.states(context)).toEqual(['uploaded']);
}, 90000);

it('withholds partial bytes across an HTTP process crash and resumes only the original job', async () => {
  const { context, row, path } = await uploaded(fixture);
  const { target, metadata } = await fixture.workflows.descriptor(context);
  const bytes = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3);
  const input = { target, jobId: metadata.jobId, storageKey: randomUUID(), bytes };
  const { availability } = fixture.workflows;
  const child = new AttachmentHttpProcess();
  const resource = new URL(contentUrl(path.replace(row.id, target.id), context.messageId));
  const read = (base: string) =>
    fetch(new URL(resource.pathname + resource.search, base), { headers: auth(context) });
  const complete = (value: typeof input) =>
    fixture.workflows.metadata(context, (scope) => availability.complete(scope, value));
  try {
    const base = await child.open(fixture.storage.root);
    const prepared = await fixture.workflows.metadata(context, (scope) =>
      availability.prepareContent(scope, input),
    );
    expect(prepared.state).toBe('pending');
    expect((await read(base)).status).toBe(404);
    await child.crash();
    const restarted = await child.open(fixture.storage.root);
    expect(child.plannedCrashes).toBe(1);
    expect(
      await fixture.workflows.metadata(context, (scope) => availability.describe(scope, target)),
    ).toEqual(prepared);
    await expect(complete({ ...input, jobId: randomUUID() })).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
    await expect(complete({ ...input, bytes: bytes.slice(0, 3) })).rejects.toMatchObject({
      code: 'COMMAND_CONFLICT',
    });
    expect((await read(restarted)).status).toBe(404);
    expect(await complete(input)).toMatchObject({
      id: target.id,
      jobId: metadata.jobId,
      state: 'available',
    });
    const result = await read(restarted);
    expect(result.status).toBe(200);
    expect(new Uint8Array(await result.arrayBuffer())).toEqual(bytes);
  } finally {
    await child.close();
  }
}, 90000);
