import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import type { CallPeerRequest } from '#modules/messaging';
import type { PolicyScenario } from '../fixtures/user-group-policy.js';
import { openTransferHttpFixture, type TransferHttpFixture } from '../fixtures/transfer-http.js';
let f: TransferHttpFixture;
beforeAll(async () => {
  f = await openTransferHttpFixture();
});
afterAll(async () => {
  await f.close();
});
it('fails closed for the exact own empty physical call probe and recovers after its exact DROP', async () => {
  const s = await f.seed(),
    subject = await f.state.subject(s),
    key = randomUUID();
  await f.state.responsibility(s, subject);
  await f.state.message(s, subject);
  const before = await f.own.snapshot(s),
    name = await f.own.createCallProbe();
  try {
    const response = await f.transfer(s, subject, { idempotency_key: key });
    expect(response.status).toBe(503);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(
      'DEPENDENCY_UNAVAILABLE',
    );
    expect(await f.own.snapshot(s)).toEqual(before);
  } finally {
    await f.own.dropCallProbe(name);
  }
  expect(await f.own.callProbeAbsent(name)).toBe(true);
  await f.transferred(await f.transfer(s, subject, { idempotency_key: key }));
  const final = await f.own.snapshot(s);
  expect(final['dialog_commands']).toHaveLength(1);
  expect(final['change_intents']).toHaveLength(1);
  expect(await f.own.subject(s, subject.id)).toMatchObject({ version: 1, assignment_version: 1 });
});

const readPeers = `
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './dist/app.module.js';
import { ChannelConsentFacade, MessageResourceReferencesFacade } from '#modules/messaging';
import { LocalCookieAuthenticationFacade, LocalAuthenticationFacade } from '#modules/identity';
import { AccessFacade, AccessReadFacade } from '#modules/access';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DomainError } from '#shared/domain/domain-error';

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const { cookie, requests, readOnly } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
const app = await NestFactory.createApplicationContext(AppModule, { logger: false, abortOnError: false });
try {
  const proof = await app.get(LocalCookieAuthenticationFacade).verify({ cookie });
  const { tenantId } = app.get(LocalAuthenticationFacade).resolve(proof);
  const channel = app.get(ChannelConsentFacade);
  const results = [];
  for (const input of requests) {
    const locks = [
      { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
      { rank: 20, namespace: 'connections-account', tenantId, resourceId: input.accountId, mode: 'shared' },
      { rank: 30, namespace: 'messaging-subject', tenantId, resourceId: input.subjectId, mode: 'exclusive' },
    ];
    try {
      const peer = await app.get(TransactionRunner).run({ admission: proof, operationId: randomUUID(), locks }, async scope => {
        const context = await app.get(AccessFacade).resolveCurrentContext(scope, { kind: 'local_cookie', proof });
        if (!readOnly) return channel.requireCurrentCallPeer(scope, context, input);
        const plan = await app.get(AccessReadFacade).create(scope, context);
        const reference = await app.get(MessageResourceReferencesFacade).load(scope, plan, {
          subjectId: input.subjectId, messageId: null, expectedGeneration: input.expectedGeneration,
        });
        return channel.requireCallReadTarget(scope, reference, input);
      });
      results.push(peer);
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      results.push(error.code);
    }
  }
  process.stdout.write(JSON.stringify(results));
} finally {
  await app.close();
}`;

const runPeerProbe = promisify(execFile);
async function callPeers(
  s: PolicyScenario,
  requests: readonly CallPeerRequest[],
  readOnly = false,
): Promise<unknown> {
  const pending = runPeerProbe(process.execPath, ['--input-type=module', '-e', readPeers], {
    cwd: new URL('../../', import.meta.url),
    env: { NODE_ENV: 'test', DATABASE_URL: f.access.database.runtimeUrl },
    encoding: 'utf8',
    timeout: 30000,
  });
  pending.child.stdin?.end(JSON.stringify({ cookie: s.cookie, requests, readOnly }));
  const { stdout } = await pending;
  const responses: unknown = JSON.parse(stdout);
  return responses;
}

async function callContext() {
  const s = await f.seed({ actorRole: 'tenant_admin', targetRole: 'tenant_admin' });
  const subject = await f.state.subject(s);
  await f.transferred(await f.transfer(s, subject));
  const session = await f.start(s, subject, 1, 1);
  const selection = {
    subjectId: subject.id,
    conversationId: subject.conversationId,
    accountId: subject.accountId,
    expectedSessionId: session,
    expectedGeneration: 7,
    expectedAssignmentVersion: 1,
  };
  return { s, subject, session, selection };
}

it(
  'allows only read access to a direct call before transfer consent',
  { timeout: 30_000 },
  async () => {
    const { s, subject, selection } = await callContext();
    const externalId = '900719925474099301';
    await f.access.database.admin.query(
      'UPDATE messaging.conversations SET external_id=$3 WHERE tenant_id=$1 AND id=$2',
      [s.tenantId, subject.conversationId, externalId],
    );
    const target = { ...selection, direction: 'outgoing' } as const;
    const other = await f.state.subject(s);
    const viewer = await f.other(s);
    const peer = { kind: 'direct', externalId };

    expect(
      await callPeers(
        viewer,
        [
          target,
          { ...target, conversationId: other.conversationId },
          { ...target, expectedSessionId: randomUUID() },
          { ...target, expectedAssignmentVersion: 2 },
        ],
        true,
      ),
    ).toEqual([peer, 'RESOURCE_UNAVAILABLE', 'RESOURCE_UNAVAILABLE', 'RESOURCE_UNAVAILABLE']);
    expect(await callPeers(s, [target], true)).toEqual([peer]);
    expect(await callPeers(s, [target])).toEqual(['CHANNEL_CHOICE_REQUIRED']);
    expect(await callPeers(viewer, [target])).toEqual(['OWNERSHIP_CHANGED']);
  },
);

it.each([
  ['telegram', '900719925474099301', '900719925474099301'],
  ['whatsapp', '15550100101@s.whatsapp.net', '15550100101@s.whatsapp.net'],
  ['max', '-9007199254740993054', '9007199254740998'],
])(
  'returns the owned %s external conversation ID for outbound and matching inbound calls',
  { timeout: 30_000 },
  async (provider, externalId, peerId) => {
    const { s, subject, session, selection } = await callContext();
    const admin = f.access.database.admin;
    await admin.query('UPDATE connections.accounts SET provider=$3 WHERE tenant_id=$1 AND id=$2', [
      s.tenantId,
      subject.accountId,
      provider,
    ]);
    await admin.query(
      'UPDATE messaging.conversations SET external_id=$3, identity=$4 WHERE tenant_id=$1 AND id=$2',
      [
        s.tenantId,
        subject.conversationId,
        externalId,
        { messenger: provider, external_peer_id: peerId },
      ],
    );
    const ref = await f.acknowledged(await f.ack(s, subject, session));
    const selected = {
      ...selection,
      consentId: ref.consent_id,
      consentVersion: ref.consent_version,
    };
    const observed = { tenantId: s.tenantId, accountId: subject.accountId, externalId };
    const incoming = { ...selected, direction: 'incoming', observed } as const;
    const peer = { kind: 'direct', externalId };
    const otherAccount = s.accountIds[1];
    if (!otherAccount) throw new Error('Second account missing');
    expect(
      await callPeers(s, [
        { ...selected, direction: 'outgoing' },
        incoming,
        { ...incoming, observed: { ...observed, tenantId: randomUUID() } },
        { ...incoming, observed: { ...observed, accountId: otherAccount } },
        { ...incoming, observed: { ...observed, externalId: subject.conversationId } },
      ]),
    ).toEqual([peer, peer, 'RESOURCE_UNAVAILABLE', 'RESOURCE_UNAVAILABLE', 'RESOURCE_UNAVAILABLE']);
  },
);

it(
  'binds the private call peer to the chosen route, consent, session, assignment and generation',
  { timeout: 60_000 },
  async () => {
    const { s, subject, session, selection } = await callContext();
    const accountId = s.accountIds[1];
    if (!accountId) throw new Error('Second account missing');
    const second = await f.own.route(s, subject, accountId);
    const other = await f.state.subject(s);
    await f.access.database.admin.query(
      'UPDATE messaging.conversations SET external_id=$3 WHERE tenant_id=$1 AND id=$2',
      [s.tenantId, second.conversationId, '389002'],
    );
    const old = await f.acknowledged(await f.ack(s, subject, session));
    const next = await f.acknowledged(await f.ack(s, second, session));
    const outgoing = { ...selection, direction: 'outgoing' } as const;
    const original = {
      ...outgoing,
      consentId: old.consent_id,
      consentVersion: old.consent_version,
    };
    const selected = {
      ...outgoing,
      conversationId: second.conversationId,
      accountId,
      consentId: next.consent_id,
      consentVersion: next.consent_version,
    };
    expect(
      await callPeers(s, [
        selected,
        original,
        outgoing,
        { ...selected, conversationId: other.conversationId },
        { ...selected, accountId: subject.accountId },
        { ...selected, expectedSessionId: randomUUID() },
        { ...selected, expectedAssignmentVersion: 2 },
        { ...selected, expectedGeneration: 8 },
      ]),
    ).toEqual([
      { kind: 'direct', externalId: '389002' },
      'CHANNEL_CHOICE_REQUIRED',
      'CHANNEL_CHOICE_REQUIRED',
      'RESOURCE_UNAVAILABLE',
      'RESOURCE_UNAVAILABLE',
      'OWNERSHIP_CHANGED',
      'ASSIGNMENT_CONFLICT',
      'GENERATION_CONFLICT',
    ]);
    expect(await callPeers(await f.other(s), [selected])).toEqual(['OWNERSHIP_CHANGED']);
    expect(await callPeers(await f.seed(), [selected])).toEqual(['RESOURCE_UNAVAILABLE']);
    await f.transferred(
      await f.transfer(s, subject, {
        expected_version: 2,
        expected_assignment_version: 1,
        target_group_id: subject.groupId,
      }),
    );
    expect(await callPeers(s, [selected])).toEqual(['OWNERSHIP_CHANGED']);
  },
);

it.each(['group', 'channel', 'unknown'])(
  'withholds a %s call peer even with current consent',
  { timeout: 30_000 },
  async (kind) => {
    const { s, subject, session, selection } = await callContext();
    await f.access.database.admin.query(
      'UPDATE messaging.conversations SET kind=$3 WHERE tenant_id=$1 AND id=$2',
      [s.tenantId, subject.conversationId, kind],
    );
    const ref = await f.acknowledged(await f.ack(s, subject, session));
    const selected = {
      ...selection,
      consentId: ref.consent_id,
      consentVersion: ref.consent_version,
    };
    expect(
      await callPeers(s, [
        { ...selected, direction: 'outgoing' },
        {
          ...selected,
          direction: 'incoming',
          observed: {
            tenantId: s.tenantId,
            accountId: subject.accountId,
            externalId: subject.conversationId,
          },
        },
      ]),
    ).toEqual(['RESOURCE_UNAVAILABLE', 'RESOURCE_UNAVAILABLE']);
  },
);
