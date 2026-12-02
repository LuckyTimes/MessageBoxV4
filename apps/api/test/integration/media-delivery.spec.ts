import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { MediaDeliveryStateResponse, MessageBoxHistoryResponse } from '@app/contracts';
import { AppConfig } from '#platform/config/app-config';
import { attachmentLocks } from '../../src/modules/media-entrypoints/application/attachment-planning.js';
import { PostgresAttachmentReferences } from '../../src/modules/media/infrastructure/attachment-reference.adapter.js';
import { PostgresAttachmentAvailability } from '../../src/modules/media/infrastructure/persistence/attachment-availability.repository.js';
import { PrivateAttachmentStorage } from '../../src/modules/media/infrastructure/private-attachment-storage.js';
import { PostgresMessageAttachmentReferences } from '../../src/modules/messaging/infrastructure/message-attachment-references.adapter.js';
import { historyCutoff } from '../fixtures/history-seed.js';
import type { OutgoingCase } from '../fixtures/outgoing-native-case.js';
import { prepare } from '../fixtures/voice-atomic-assertions.js';
import { voiceRunRoot } from '../fixtures/voice-atomic-client.js';
import { voicePreparationSuite } from '../fixtures/voice-atomic-fixture.js';
import { registerCachedProvenance } from '../fixtures/media-delivery-provenance.js';
import { registerHttpRanges } from '../fixtures/media-delivery-http-ranges.js';
import { registerDeliveryAcl } from '../fixtures/media-delivery-acl.js';
import { registerDeliverySessions } from '../fixtures/media-delivery-sessions.js';
import { registerDeliveryFences } from '../fixtures/media-delivery-fences.js';
import { beforeAll, afterAll, expect, it } from 'vitest';
import { openAttachmentsFixture, type AttachmentsFixture } from '../fixtures/media-delivery.js';
import { registerDeliveryRanges } from '../fixtures/media-delivery-ranges.js';
import {
  registerDeliveryMatrix,
  registerDeliveryAssociations,
  registerDeliveryStates,
} from '../fixtures/media-delivery-matrix.js';

const run = process.env['RUN_ID'] ?? '';
const group = run.includes('ranges')
  ? 'ranges'
  : run.includes('fences')
    ? 'fences'
    : run.includes('sessions')
      ? 'sessions'
      : run.includes('states')
        ? 'states'
        : run.includes('assoc')
          ? 'assoc'
          : 'matrix';

if (run === 'mb4-059-h01') registerPrivacyHeaders();
else if (run.startsWith('mb4-059-outgoing-')) registerOutgoingDelivery();
else if (group === 'ranges') registerDeliveryRanges();
else {
  let fixture: AttachmentsFixture | undefined;
  beforeAll(async () => {
    fixture = await openAttachmentsFixture();
  }, 30000);
  afterAll(async () => {
    await fixture?.close();
  }, 30000);
  const registrations = {
    sessions: registerDeliverySessions,
    fences: registerDeliveryFences,
    matrix: (get: () => AttachmentsFixture) => {
      registerDeliveryMatrix(get);
      registerHttpRanges(get);
    },
    states: (get: () => AttachmentsFixture) => {
      registerDeliveryStates(get);
      registerCachedProvenance(get);
    },
    assoc: (get: () => AttachmentsFixture) => {
      registerDeliveryAssociations(get);
      registerDeliveryAcl(get);
    },
  };
  const register = registrations[group];
  register(() => {
    if (!fixture) throw new Error('Delivery fixture unavailable');
    return fixture;
  });
}

function registerPrivacyHeaders(): void {
  it('keeps private media headers when the dialog credential boundary rejects delivery', async () => {
    const runner = new URL(
      '../../../../.cache/messagebox-v4/MB4-059/media-no-store-before-guard-correction-20261128/runner/acl.mjs',
      import.meta.url,
    );
    await promisify(execFile)(process.execPath, [runner.pathname], { timeout: 110000 });
  }, 115000);
}

function registerOutgoingDelivery(): void {
  const current = voicePreparationSuite();
  it('serves the private voice upload by its canonical history descriptor', async () => {
    const c = current();
    const bytes = await readFile(oggFixture);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(
      '1f5bcf1714ad5d6a68e76916ad5d7a4b25ad8efa524e42cd3a9d7fef22cc6db6',
    );
    const voice = await prepare(c);
    const sent = await c.accepted(await c.send());
    const incomingMessage = await seedIncomingVoice(c, bytes);
    const history = await c.f.client.get(c.actor, 'subjects/' + c.request.subject_id + '/history');
    expect(history.status).toBe(200);
    const items = MessageBoxHistoryResponse.parse(await history.json()).items;
    const descriptor = historyVoice(items, sent.message_id);
    const incoming = historyVoice(items, incomingMessage);
    expect(descriptor).not.toBe(voice.uploadId);
    const canonical = privateRoute(c, descriptor, sent.message_id);
    await assertVoiceDelivery(c, privateRoute(c, voice.uploadId, sent.message_id), bytes);
    await assertVoiceDelivery(c, privateRoute(c, incoming, incomingMessage), bytes);
    await assertUnavailable(await deliveryFetch(c, privateRoute(c, randomUUID(), sent.message_id)));
    await assertUnavailable(await deliveryFetch(c, privateRoute(c, descriptor, incomingMessage)));
    await assertUnavailable(await deliveryFetch(c, canonical, c.f.principals.foreign));
    await assertVoiceDelivery(c, canonical, bytes);
    await assertRange(c, canonical, bytes);
    await assertWrongAccountDenied(c, descriptor, canonical);
    await assertRevocation(c, canonical, privateRoute(c, voice.uploadId, sent.message_id));
  }, 40000);
}

const oggFixture =
  '.cache/messagebox-v4/MB4-021/orca-native-voice-verification/run-003/output/tone-48000-1.wav-a.ogg';

function historyVoice(items: MessageBoxHistoryResponse['items'], messageId: string): string {
  const item = items.find((entry) => entry.kind === 'message' && entry.id === messageId);
  if (item?.kind !== 'message') throw new Error('Missing message in authorized history');
  const [descriptor] = item.attachments;
  if (item.attachments.length !== 1 || descriptor?.kind !== 'voice')
    throw new Error('Missing canonical voice descriptor in authorized history');
  return descriptor.id;
}

async function seedIncomingVoice(c: OutgoingCase, bytes: Uint8Array): Promise<string> {
  const {
    subject_id: subjectId,
    account_id: accountId,
    conversation_id: conversationId,
    session_id: sessionId,
    dialog_generation: generation,
  } = c.request;
  const history = c.f.seed.history;
  const occurredAt = new Date().toISOString();
  const messageId = await history.message(
    c.actor,
    {
      id: subjectId,
      groupId: history.group(c.actor),
      generation,
      routes: [{ id: conversationId, accountId, provider: 'telegram' }],
    },
    { sessionId, occurredAt },
  );
  const { runner, authentication, database } = c.f.access.services;
  const proof = await authentication.verifyCookie(c.actor.cookie.slice('mb_session='.length));
  const command = {
    subjectId,
    messageId,
    sessionId,
    generation,
    assignmentVersion: c.request.expected_assignment_version,
  };
  const references = new PostgresMessageAttachmentReferences(
    runner,
    database,
    new PostgresAttachmentReferences(runner, database),
  );
  const storage = new PrivateAttachmentStorage(
    new AppConfig({
      DATABASE_URL: c.f.access.database.runtimeUrl,
      NODE_ENV: 'test',
      MESSAGEBOX_MEDIA_STORAGE_ROOT: voiceRunRoot(),
    }),
  );
  const availability = new PostgresAttachmentAvailability(runner, database, storage);
  await runner.run(
    {
      admission: proof,
      operationId: 'mb4-059:incoming-fixture',
      locks: attachmentLocks(c.actor.tenantId, command, [accountId]),
    },
    async (scope) => {
      const [id] = (await references.record(scope, { subjectId, messageId, kinds: ['voice'] }))
        .attachmentIds;
      if (!id) throw new Error('Missing incoming attachment descriptor');
      const target = { id, subjectId, messageId, generation };
      const { jobId } = await availability.initialize(scope, {
        target,
        unsupported: false,
        provenance: {
          generation,
          sourceAt: occurredAt,
          cutoffAt: historyCutoff,
          protected: false,
          viewOnce: false,
          control: false,
          tombstone: false,
        },
      });
      const input = { target, jobId, storageKey: randomUUID(), bytes };
      await availability.prepareContent(scope, input);
      await availability.complete(scope, input);
    },
  );
  return messageId;
}

function privateRoute(c: OutgoingCase, id: string, messageId: string) {
  const base = 'subjects/' + c.request.subject_id + '/attachments/' + id;
  const query =
    '?dialog_generation=' + String(c.request.dialog_generation) + '&message_id=' + messageId;
  return { id, metadata: base + query, content: base + '/content' + query };
}

function deliveryFetch(
  c: OutgoingCase,
  route: ReturnType<typeof privateRoute>,
  actor = c.actor,
): Promise<Response> {
  return fetch(c.f.client.base + '/api/v1/' + route.content, {
    headers: { cookie: actor.cookie, range: 'bytes=0-7' },
    signal: AbortSignal.timeout(20000),
  });
}

async function assertVoiceDelivery(
  c: OutgoingCase,
  route: ReturnType<typeof privateRoute>,
  bytes: Uint8Array,
): Promise<void> {
  const metadata = await c.f.client.get(c.actor, route.metadata);
  const content = await c.f.client.get(c.actor, route.content);
  expect({ describe: metadata.status, content: content.status }).toEqual({
    describe: 200,
    content: 200,
  });
  expect(MediaDeliveryStateResponse.parse(await metadata.json())).toEqual({
    id: route.id,
    state: 'available',
    retry_at: null,
  });
  expect(metadata.headers.get('cache-control')).toBe('no-store');
  expect(content.headers.get('cache-control')).toBe('no-store');
  expect(content.headers.get('content-type')).toBe('audio/ogg');
  expect(new Uint8Array(await content.arrayBuffer())).toEqual(new Uint8Array(bytes));
}

async function assertRange(
  c: OutgoingCase,
  route: ReturnType<typeof privateRoute>,
  bytes: Uint8Array,
): Promise<void> {
  const response = await deliveryFetch(c, route);
  expect(response.status).toBe(206);
  expect(response.headers.get('content-range')).toBe('bytes 0-7/' + String(bytes.length));
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array(bytes.slice(0, 8)));
}

async function assertUnavailable(response: Response): Promise<void> {
  expect(response.status).toBe(404);
  expect(response.headers.get('content-range')).toBeNull();
  expect(response.headers.get('content-disposition')).toBeNull();
  expect(await response.json()).toMatchObject({ error: { code: 'RESOURCE_UNAVAILABLE' } });
}

async function assertWrongAccountDenied(
  c: OutgoingCase,
  descriptor: string,
  route: ReturnType<typeof privateRoute>,
): Promise<void> {
  const admin = c.f.access.database.admin;
  const parameters = [c.actor.tenantId, descriptor];
  const statement = 'UPDATE media.attachments SET account_id=$3 WHERE tenant_id=$1 AND id=$2';
  expect((await admin.query(statement, [...parameters, randomUUID()])).rowCount).toBe(1);
  try {
    await assertUnavailable(await deliveryFetch(c, route));
    await assertUnavailable(await c.f.client.get(c.actor, route.metadata));
  } finally {
    await admin.query(statement, [...parameters, c.request.account_id]);
  }
}

async function deliveryCheckpoint(c: OutgoingCase, action: 'arm' | 'reached' | 'release') {
  const result = await fetch(c.f.client.base + '/__mb4-059/delivery/' + action, {
    method: 'POST',
    signal: AbortSignal.timeout(5000),
  });
  expect(result.status).toBe(200);
  return await result.text();
}

async function assertRevocation(
  c: OutgoingCase,
  canonical: ReturnType<typeof privateRoute>,
  upload: ReturnType<typeof privateRoute>,
): Promise<void> {
  await deliveryCheckpoint(c, 'arm');
  const pending = c.track(deliveryFetch(c, canonical));
  try {
    await expect.poll(() => deliveryCheckpoint(c, 'reached'), { timeout: 5000 }).toBe('true');
    await c.groups([]);
  } finally {
    await deliveryCheckpoint(c, 'release');
  }
  const late = await pending;
  expect([403, 404]).toContain(late.status);
  expect(late.headers.get('content-range')).toBeNull();
  expect(late.headers.get('content-disposition')).toBeNull();
  expect(late.headers.get('content-type')).toMatch(/^application\/json/u);
  await late.arrayBuffer();
  await assertUnavailable(await deliveryFetch(c, canonical));
  await assertUnavailable(await deliveryFetch(c, upload));
}
