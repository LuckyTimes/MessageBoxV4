import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import type { ProviderAccount } from '#modules/connections';
import { prepareCall, type CallOwner } from '../domain/call-control.js';
import { PrivateCallMediaHandshake } from './private-call-media-handshake.js';

const now = Date.parse('2026-04-15T12:30:00Z');
const tenantId = randomUUID();
const nativeAccountId = randomUUID();
const account: ProviderAccount = {
  tenantId,
  id: randomUUID(),
  provider: 'telegram',
  name: 'Synthetic account',
  enabled: true,
  archived: false,
  configVersion: 1,
  resourceRevision: 1,
  accountGeneration: 1,
  nativeConnected: true,
  nativeBinding: {
    connectorId: 'fixture',
    companyId: tenantId,
    nativeAccountId,
    profile: 'fixture',
    credentialRef: 'fixture',
  },
};
const owner: CallOwner = {
  tenantId,
  actorId: randomUUID(),
  authKind: 'local_cookie',
  loginSessionHash: 'a'.repeat(64),
  clientInstanceId: randomUUID(),
  authorityStamp: 'fixture',
  sessionId: randomUUID(),
  assignmentVersion: 1,
  dialogGeneration: 1,
  accountGeneration: account.accountGeneration,
};

it('reads the private lease expiry in the UTC formats emitted by the native providers', async () => {
  const target = {
    tenantId,
    accountId: account.id,
    subjectId: randomUUID(),
    conversationId: randomUUID(),
    callId: randomUUID(),
    transportEpoch: 'call:1',
  };
  const nativeCallId = randomUUID();
  const nativeGeneration = randomUUID();
  const call = {
    ...prepareCall({ ...target, id: target.callId, provider: account.provider, owner, now }),
    providerCallId: nativeCallId,
  };
  const handshake = new PrivateCallMediaHandshake(
    { findCurrent: () => Promise.resolve(account) },
    { now: () => now },
  );
  const { lease } = await handshake.prepare(
    { tenantId, locks: [], operationId: randomUUID() },
    call,
    {
      account,
      owner,
      target,
      directionalCapability: { supported: true, outgoing: true },
      nativeCallId,
      nativeGeneration,
      direction: 'outgoing',
      origin: 'https://calls.example.invalid',
      nativeTicket: 'A'.repeat(43),
      nativeTicketExpiresAt: now + 30_000,
      browserTicketDigest: 'b'.repeat(64),
      serviceCredential: 'fixture',
    },
  );
  const reply = (expiry: string) => ({
    call: {
      id: nativeCallId,
      account_id: nativeAccountId,
      generation: nativeGeneration,
      direction: 'outbound',
      state: 'prepared',
      media_ready: true,
      lease_expires_at: expiry,
    },
  });
  const read = (stamp: string) => lease.readExpiry(reply(stamp), now, now + 10_000);
  expect(read('2026-04-15T12:30:07.123456Z')).toBe(now + 7123);
  expect(read('2026-04-15T12:30:07.123456+00:00')).toBe(now + 7123);
  expect(read('2026-04-15T12:30:07.123456')).toBeNull();
});
