import 'reflect-metadata';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { registerContactBodyParsers, registerOutgoingCommandBodyParser } from '#modules/messaging';
import { randomUUID } from 'node:crypto';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  MessageBoxMarkReadResponse,
  MessageBoxSessionCommandResponse,
  MessageBoxTransferResponse,
} from '@app/contracts';
import { DomainExceptionFilter } from '#platform/http/errors';
import { AppModule } from '../../src/app.module.js';
import { openDatabaseFixture, type DatabaseFixture } from '../fixtures/database.js';
import { HistorySeed, historyStamp } from '../fixtures/history-seed.js';
import { sessionCommand } from '../fixtures/session-race-support.js';
import {
  openCorpus,
  type Tenant,
  type TenantIsolationCorpus,
} from '../fixtures/tenant-isolation-corpus.js';
import {
  error,
  history,
  http,
  mark,
  read,
  session,
  subjectPath,
  transfer,
} from '../fixtures/tenant-isolation-fixture.js';

let corpus: TenantIsolationCorpus;
let database: DatabaseFixture;
const teardown: (() => Promise<void>)[] = [];
let app: Awaited<ReturnType<typeof NestFactory.create>>;

beforeAll(async () => {
  database = await openDatabaseFixture('generated');
  teardown.push(() => database.close());
  app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  teardown.push(() => app.close());
  const filter = app.get(DomainExceptionFilter);
  app.use((request: IncomingMessage, _response: ServerResponse, next: () => void) => {
    filter.assignCorrelation(request);
    next();
  });
  app.useGlobalFilters(filter);
  registerOutgoingCommandBodyParser(app);
  registerContactBodyParsers(app);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  await app.listen(18731, '127.0.0.1');
  corpus = await openCorpus();
  teardown.push(() => corpus.close());
}, 120_000);

afterAll(async () => {
  await Promise.all(teardown.map((close) => close()));
});

async function conversation({ manager, owner, current, account }: Tenant) {
  const fixture = new HistorySeed(database.admin);
  const actor = {
    ...manager,
    actorId: manager.userId,
    targetId: owner.userId,
    cookie: '',
    csrf: '',
    groupIds: [current.id],
    accountIds: [account.id],
  };
  const subject = await fixture.subject(actor);
  const sessionId = await fixture.session(actor, subject, { endedAt: null });
  const ingest = (occurredAt = historyStamp) =>
    fixture.message(actor, subject, { sessionId, occurredAt });
  const route = subjectPath(subject.id, 'read');
  const submit = (ids: readonly string[]) =>
    http('POST', route, manager.headers, {
      dialog_generation: subject.generation,
      expected_assignment_version: 0,
      session_id: sessionId,
      message_ids: ids,
    });
  const receipt = (ids: readonly string[]) => read(submit(ids), 200, MessageBoxMarkReadResponse);
  const close = () =>
    read(
      http(
        'POST',
        subjectPath(subject.id, 'session-commands'),
        manager.headers,
        sessionCommand({ action: 'close', session_id: sessionId, expected_assignment_version: 0 }),
      ),
      200,
      MessageBoxSessionCommandResponse,
    );
  return { ingest, receipt, submit, close, subject, session: sessionId };
}

async function effects(tenant: Tenant, sessionId: string) {
  const result = await database.admin.query<{ receipts: number; sends: number; attempts: number }>(
    'SELECT (SELECT count(*)::int FROM messaging.message_reads WHERE tenant_id=$1 AND session_id=$2) receipts, (SELECT count(*)::int FROM messaging.outgoing_outbox WHERE tenant_id=$1) sends, (SELECT count(*)::int FROM messaging.send_attempts WHERE tenant_id=$1) attempts',
    [tenant.tenantId, sessionId],
  );
  return result.rows[0];
}

describe.each([
  ['A', 'B'],
  ['B', 'A'],
] as const)('UI isolation %s to %s', (here, there) => {
  it('UI-014 returns only current-group history despite the same external message ID', async () => {
    const own = corpus.tenants[here];
    const other = corpus.tenants[there];
    const get = (id: string) => http('GET', subjectPath(id, 'history'), own.manager.headers);
    const page = await history(own.manager.headers, own.subject.id);
    expect(page.items.filter((item) => item.kind === 'message')).toMatchObject([
      { id: own.visible, external_message_id: '12345', account: { id: own.account.id } },
    ]);
    const admin = await history(own.owner.headers, own.subject.id);
    expect(admin.items.map((item) => item.id)).toContain(own.hidden);
    await corpus.expectForeignAndUnknownError(get, other.subject.id, 404);
  }, 15_000);

  it('UI-018 rejects a viewer and a mixed-tenant read without writing receipts', async () => {
    const own = corpus.tenants[here];
    const other = corpus.tenants[there];
    await corpus.unchanged(async () => {
      expect((await error(mark(own.supervisor.headers, own, own.visible), 409)).code).toBe(
        'OWNERSHIP_CHANGED',
      );
      expect(await error(mark(own.manager.headers, own, other.visible), 404)).toEqual(
        await error(mark(own.manager.headers, own, randomUUID()), 404),
      );
    });
  });

  it('UI-008 concurrent start and replay result in one active responsibility', async () => {
    const tenant = corpus.tenants[here];
    const { id } = await corpus.freshSubject(tenant, 'conversation');
    const key = randomUUID();
    const start = () =>
      read(
        http(
          'POST',
          subjectPath(id, 'session-commands'),
          tenant.manager.headers,
          sessionCommand({ idempotency_key: key }),
        ),
        200,
        MessageBoxSessionCommandResponse,
      );
    const [first, second] = await Promise.all([start(), start()]);
    expect(first).toEqual(second);
    expect(first.current.responsibility).toMatchObject({ owner_user_id: tenant.manager.userId });
    await corpus.unchanged(async () => {
      expect(await start()).toEqual(first);
    });
    const result = await database.admin.query(
      'SELECT id FROM messaging.responsibilities WHERE tenant_id=$1 AND subject_id=$2 AND ended_at IS NULL',
      [tenant.tenantId, id],
    );
    expect(result.rowCount).toBe(1);
  });

  it('UI-009 removes access immediately after transfer and fences stale history', async () => {
    const own = corpus.tenants[here];
    const subject = await corpus.freshSubject(own, 'contact');
    const actor = own.supervisor.headers;
    const before = await session(actor, subject.id);
    const outcome = await read(
      transfer(actor, before, own.historical.id),
      200,
      MessageBoxTransferResponse,
    );
    expect(outcome.status).toBe('access_revoked');
    await corpus.unchanged(async () => {
      await error(http('GET', subjectPath(subject.id, 'history'), actor), 404);
      await error(http('GET', subjectPath(subject.id, 'session'), actor), 404);
    });
    expect(await session(own.owner.headers, subject.id)).toMatchObject({
      current_group_id: own.historical.id,
      assignment_version: before.assignment_version + 1,
    });
  });

  it('UI-038 rejects staff administration and platform content access', async () => {
    const { manager, subject } = corpus.tenants[here];
    await corpus.unchanged(async () => {
      await error(http('GET', 'memberships', manager.headers), 403);
      await error(http('GET', subjectPath(subject.id, 'history'), corpus.platform), 401);
    });
  });
});

it('QA-019 reads 100 + 20, rejects 101 and never enqueues an outbound message', async () => {
  const tenant = corpus.tenants.A;
  const dialog = await conversation(tenant);
  const ids: string[] = [];
  for (let i = 0; i < 120; i += 1) ids.push(await dialog.ingest());
  await corpus.unchanged(async () => {
    expect((await error(dialog.submit(ids.slice(0, 101)), 422)).code).toBe('INVALID_READ_REQUEST');
  });
  const first = await dialog.receipt(ids.slice(0, 100));
  expect(first.accepted_message_ids.toSorted()).toEqual(ids.slice(0, 100).toSorted());
  expect(first.unread_count).toBe(20);
  const last = await dialog.receipt(ids.slice(100));
  expect(last.unread_count).toBe(0);
  expect(await effects(tenant, dialog.session)).toEqual({ receipts: 120, sends: 0, attempts: 0 });
}, 20_000);

it('QA-019 leaves older late inbound unread before and after a replayed read', async () => {
  const tenant = corpus.tenants.B;
  const dialog = await conversation(tenant);
  const id = await dialog.ingest();
  expect((await dialog.receipt([id])).unread_count).toBe(0);
  const late = await dialog.ingest('2026-11-09T10:00:00.000000+00:00');
  const replay = await dialog.receipt([id]);
  expect(replay.unread_count).toBe(1);
  expect(replay.accepted_message_ids).toEqual([id]);
  expect(await effects(tenant, dialog.session)).toEqual({ receipts: 1, sends: 0, attempts: 0 });
  expect((await dialog.receipt([late])).unread_count).toBe(0);
});

it('QA-019 preserves one receipt when read precedes close and rejects the late retry', async () => {
  const tenant = corpus.tenants.A;
  const dialog = await conversation(tenant);
  const id = await dialog.ingest();
  expect((await dialog.receipt([id])).accepted_message_ids).toEqual([id]);
  await dialog.close();
  await corpus.unchanged(async () => {
    expect((await error(dialog.submit([id]), 409)).code).toBe('OWNERSHIP_CHANGED');
  });
  expect(await effects(tenant, dialog.session)).toEqual({ receipts: 1, sends: 0, attempts: 0 });
});

it('QA-019 writes nothing when close precedes the read', async () => {
  const tenant = corpus.tenants.B;
  const dialog = await conversation(tenant);
  const id = await dialog.ingest();
  await dialog.close();
  await corpus.unchanged(async () => {
    expect((await error(dialog.submit([id]), 409)).code).toBe('OWNERSHIP_CHANGED');
  });
  expect(await effects(tenant, dialog.session)).toEqual({ receipts: 0, sends: 0, attempts: 0 });
});
