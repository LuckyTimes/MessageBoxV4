import { expect, it } from 'vitest';
import {
  ReadScopedOutboundPolicy,
  type ScopedOutboundPolicySource,
} from '../../src/modules/connections/application/provider-contract.js';
import { providerCapabilityContexts } from '../../src/modules/connections/infrastructure/provider-capabilities-projection.js';
import {
  MessageBoxAccountGeneration,
  MessageBoxConfigVersion,
  MessageBoxProviderCapabilitiesResponse,
} from '@app/contracts';
import {
  boundAccount,
  context,
  normalizationCases,
  rawCapabilities,
  readFacts,
  runRead,
  SyntheticCapabilityTransport,
} from '../fixtures/provider-capabilities.fixture.js';
import {
  parseObservation,
  parseServerBinding,
  ProviderContractAdapter,
} from '../../src/modules/connections/infrastructure/provider-contract-adapter.js';
import {
  applicationObligations,
  providerObligationRows,
} from '../../src/modules/connections/infrastructure/provider-capabilities.matrix.js';

it.each(normalizationCases)('$id', async (item) => {
  const patch = item.profile ? { profile: item.profile } : {};
  const facts = await readFacts(item.payload, [item.context], patch);
  expect(facts[0]).toMatchObject(item.expected);
});
it('A8-15 distinguishes MAX unknown voice from incoming generic audio', async () => {
  const facts = await readFacts(
    rawCapabilities({ incoming: { voice: null, audio: true } }),
    [context('message.voice', 'incoming'), context('message.audio', 'incoming')],
    { provider: 'max', profile: 'unreviewed-max' },
  );
  expect(facts.map((fact) => fact.support)).toEqual([null, true]);
});
it('A8-16 preserves explicit MAX unknown stories hierarchy and location', async () => {
  const facts = await readFacts(
    rawCapabilities({
      stories: null,
      group_hierarchy: null,
      incoming: { location: null },
    }),
    [
      context('story.image', 'incoming'),
      context('community.hierarchy', 'incoming'),
      context('message.location_static', 'incoming'),
    ],
    { provider: 'max', profile: 'unreviewed-max' },
  );
  expect(facts.map((fact) => fact.advertisedSupport)).toEqual([null, null, null]);
  expect(facts.map((fact) => fact.presence)).toEqual(['explicit', 'explicit', 'explicit']);
  const absent = await readFacts(rawCapabilities(), [context()], {
    provider: 'max',
    profile: 'v3:c5148946340d06c9549ea3a539daab723c88fad5:max',
  });
  expect(absent[0]).toMatchObject({ support: null, presence: 'absent' });
});
it('A8-17 keeps WA omitted avatar advertised unknown despite static preservation', async () => {
  const facts = await readFacts(rawCapabilities(), [context('avatar.read', 'incoming')], {
    provider: 'whatsapp',
    profile: 'unreviewed-whatsapp',
  });
  expect(facts[0]).toMatchObject({
    support: null,
    advertisedSupport: null,
    preservationSupport: true,
    presence: 'absent',
  });
});
it('A8-18 retains explicit lifecycle flag and never invents omitted avatar support', () => {
  const observation = parseObservation(rawCapabilities({ lifecycle_stop: false }));
  expect(observation?.flags['lifecycle_stop']).toBe(false);
  expect(observation?.flags['avatars']).toBeUndefined();
  expect(
    parseObservation(rawCapabilities({ lifecycle_stop: null }))?.flags['lifecycle_stop'],
  ).toBeNull();
});
it('A8-19 rejects truthy strings and numbers instead of coercing support', () => {
  expect(parseObservation(rawCapabilities({ outgoing: { text: 'true' } }))).toBeUndefined();
  expect(parseObservation(rawCapabilities({ documents: 1 }))).toBeUndefined();
  expect(parseObservation(rawCapabilities({ documents: {} }))).toBeUndefined();
});
it('A8-20 rejects unknown fields and malformed directional maps', () => {
  expect(parseObservation(rawCapabilities({ unreviewed_feature: true }))).toBeUndefined();
  expect(parseObservation(rawCapabilities({ incoming: null }))).toBeUndefined();
  expect(
    parseObservation(rawCapabilities({ outgoing: { private_url: 'secret' } })),
  ).toBeUndefined();
});
const publicResponse = {
  schemaVersion: 1,
  accountId: '20000000-0000-4000-8000-000000000001',
  provider: 'telegram',
  accountGeneration: 0,
  configVersion: 0,
  facts: [],
};
it('A8-21 rejects private routing and credential extras at the public schema', () => {
  expect(
    MessageBoxProviderCapabilitiesResponse.safeParse({
      ...publicResponse,
      privateCredentialRef: 'private-reference',
    }).success,
  ).toBe(false);
  expect(
    MessageBoxProviderCapabilitiesResponse.safeParse({
      ...publicResponse,
      nativeAccountId: 'private-account',
    }).success,
  ).toBe(false);
});
it('A8-22 accepts canonical zero counters while rejecting unsafe negative and fractional values', () => {
  expect(MessageBoxProviderCapabilitiesResponse.safeParse(publicResponse).success).toBe(true);
  expect(MessageBoxAccountGeneration.safeParse(-1).success).toBe(false);
  expect(MessageBoxAccountGeneration.safeParse(0.5).success).toBe(false);
  expect(MessageBoxConfigVersion.safeParse(Number.MAX_SAFE_INTEGER + 1).success).toBe(false);
});
it('A8-23 preserves signed large IDs exactly and refuses a numeric native ID', async () => {
  const transport = new SyntheticCapabilityTransport();
  await runRead(transport);
  expect(transport.reads[0]?.nativeAccountId).toBe('-009007199254740993');
  expect(
    parseServerBinding({ ...boundAccount(), nativeAccountId: 9007199254740992 }),
  ).toBeUndefined();
});
it('A8-24 retains all 187 unique obligations while separating application authority', () => {
  const providerRows = [
    ...providerObligationRows('telegram'),
    ...providerObligationRows('whatsapp'),
    ...providerObligationRows('max'),
  ];
  const rows = [...providerRows, ...applicationObligations.map((entry) => entry.row)];
  const ids = rows.map((row) => row[0]);
  expect(rows).toHaveLength(187);
  expect(new Set(ids).size).toBe(187);
  expect(ids.every((id) => /^CAP-(00[1-9]|0[1-9]\d|1[0-7]\d|18[0-7])$/.test(id))).toBe(true);
  expect(providerRows.filter((row) => row[7] === 'runtime_obligation')).toHaveLength(9);
  expect(applicationObligations).toHaveLength(24);
});
it('A8-25 keeps delivery and recipient-read separate without rewriting outcomes', async () => {
  const facts = await readFacts(rawCapabilities(), [
    context('receipt.delivered', 'incoming'),
    context('receipt.recipient_read', 'incoming'),
  ]);
  expect(facts.map((fact) => fact.support)).toEqual([false, true]);
  expect(facts.map((fact) => fact.operation)).toEqual([
    'receipt.delivered',
    'receipt.recipient_read',
  ]);
});
it('A8-26 keeps call preservation distinct from observed native readiness', async () => {
  const facts = await readFacts(rawCapabilities(), [
    context('call.audio', 'incoming'),
    context('call.audio', 'outgoing'),
    context('call.video', 'incoming'),
    context('call.service_history', 'not_applicable'),
  ]);
  expect(facts.map((fact) => fact.preservationSupport)).toEqual([true, true, false, true]);
  expect(facts.map((fact) => fact.advertisedSupport)).toEqual([null, null, null, null]);
  expect(facts.map((fact) => fact.readiness)).toEqual(['unknown', 'unknown', 'unknown', 'unknown']);
});
it('A8-27 reads a synthetic exact binding with zero counters and returns sanitized facts', async () => {
  const transport = new SyntheticCapabilityTransport();
  const result = await runRead(transport);
  expect(result).toMatchObject({ status: 'observed', facts: [{ support: true }] });
  expect(transport.reads[0]).toMatchObject({ accountGeneration: 0, configVersion: 0 });
  expect(Object.isFrozen(transport.reads[0])).toBe(true);
  expect(JSON.stringify(result)).not.toContain('private-');
});
it('A8-28 refuses mismatched returned account identity instead of rebinding', async () => {
  const transport = new SyntheticCapabilityTransport();
  transport.envelopePatch = { accountId: 'foreign-account', companyId: 'foreign-company' };
  expect(await runRead(transport)).toEqual({ status: 'invalid_observation' });
  transport.envelopePatch = { provider: 'max' };
  expect(await runRead(transport)).toEqual({ status: 'invalid_observation' });
  transport.envelopePatch = { profile: 'forged-profile' };
  expect(await runRead(transport)).toEqual({ status: 'invalid_observation' });
});
it('A8-29 makes transport failure unavailable without persisting unsupported support', async () => {
  const transport = new SyntheticCapabilityTransport();
  transport.unavailable = true;
  expect(await runRead(transport)).toEqual({ status: 'unavailable' });
  transport.unavailable = false;
  expect(await runRead(transport)).toMatchObject({
    status: 'observed',
    facts: [{ support: true }],
  });
});
it('A8-30 rejects malformed observations without exposing raw error payloads', async () => {
  const transport = new SyntheticCapabilityTransport();
  transport.payload = { secret: 'private-token-and-url' };
  expect(await runRead(transport)).toEqual({ status: 'invalid_observation' });
});
it('A8-31 cancels before dispatch and discards a late cancelled observation', async () => {
  const before = new AbortController();
  before.abort();
  const transport = new SyntheticCapabilityTransport();
  expect(await runRead(transport, {}, before.signal)).toEqual({ status: 'cancelled' });
  expect(transport.reads).toHaveLength(0);
  const late = new AbortController();
  transport.afterRead = () => {
    late.abort();
  };
  expect(await runRead(transport, {}, late.signal)).toEqual({ status: 'cancelled' });
  expect(transport.reads).toHaveLength(1);
});
it('A8-32 keeps a healthy provider independent of an unavailable provider', async () => {
  const a = new SyntheticCapabilityTransport();
  a.unavailable = true;
  const b = new SyntheticCapabilityTransport();
  expect(await runRead(a)).toEqual({ status: 'unavailable' });
  expect(await runRead(b, { provider: 'whatsapp', profile: 'unreviewed-whatsapp' })).toMatchObject({
    status: 'observed',
  });
});
it('A8-33 refuses arbitrary operations before transport and never retries failure', async () => {
  const transport = new SyntheticCapabilityTransport();
  const adapter = new ProviderContractAdapter(transport, [context('provider.rpc')]);
  expect(await adapter.readCapabilities(boundAccount(), new AbortController().signal)).toEqual({
    status: 'invalid_observation',
  });
  expect(transport.reads).toHaveLength(0);
  transport.fail = true;
  expect(await runRead(transport)).toEqual({ status: 'unavailable' });
  expect(transport.reads).toHaveLength(1);
});
it('A8-34 redacts thrown private transport errors to the finite safe result', async () => {
  const transport = new SyntheticCapabilityTransport();
  transport.fail = true;
  const result = await runRead(transport);
  expect(result).toEqual({ status: 'unavailable' });
  expect(JSON.stringify(result)).not.toContain('private-token-and-url');
});

function scopedPolicyFixture() {
  const binding = boundAccount();
  const selection = Object.freeze({});
  let current: ScopedOutboundPolicySource | null = {
    binding,
    route: {
      ...binding,
      actorId: 'synthetic-actor',
      subjectId: 'synthetic-subject',
      sessionId: 'synthetic-session',
      conversationId: 'synthetic-conversation',
      subjectVersion: 1,
      assignmentVersion: 2,
      dialogGeneration: 3,
      direction: 'outgoing',
      chatKind: 'direct',
    },
    authorityRevision: 'a'.repeat(64),
    validUntilMs: Date.now() + 60_000,
  };
  const transport = new SyntheticCapabilityTransport();
  const policy = new ReadScopedOutboundPolicy(
    {
      withCurrent: (token, _signal, project) =>
        Promise.resolve(project(token === selection ? current : null)),
    },
    new ProviderContractAdapter(transport, providerCapabilityContexts),
  );
  return {
    transport,
    read: () => policy.execute(selection, new AbortController().signal),
    revoke: () => {
      current = null;
    },
  };
}

it('A9-01 projects only confirmed outgoing limits and accepted MIME for the selected chat', async () => {
  const { transport, read } = scopedPolicyFixture();
  transport.payload = rawCapabilities({
    outgoing: { text: true, document: true, voice: true },
    max_text_chars: 1,
    max_document_bytes: 60 * 1024 * 1024,
    allowed_mime_types: ['application/pdf', 'audio/ogg', 'application/private-native-id'],
  });
  const ready = { support: true, readiness: 'ready' };
  expect(await read()).toEqual({
    schemaVersion: 1,
    direction: 'outgoing',
    chatKind: 'direct',
    text: { ...ready, maxCodePoints: 1 },
    document: { ...ready, maxBytes: 50 * 1024 * 1024, allowedMimeTypes: ['application/pdf'] },
    voice: { ...ready, maxBytes: 20_971_520, allowedMimeTypes: ['audio/ogg'] },
  });
});

it('A9-02 discards a late provider result when the checked reply is revoked', async () => {
  const { transport, read, revoke } = scopedPolicyFixture();
  transport.afterRead = revoke;
  await expect(read()).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  expect(transport.reads).toHaveLength(1);
});
