import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  openProviderOperationFixture,
  type ProviderOperationFixture,
  type OperationScenario,
} from '../fixtures/provider-operation-capabilities.fixture.js';
import {
  rawCapabilities,
  boundAccount,
  context,
  SyntheticCapabilityTransport,
} from '../fixtures/provider-capabilities.fixture.js';
import { ProviderContractAdapter } from '../../src/modules/connections/infrastructure/provider-contract-adapter.js';
import { ProviderOperationRegistration } from '../../src/modules/connections/application/provider-operation-capabilities.js';
import type { ProviderOperationSnapshot } from '../../src/modules/connections/application/provider-operation-capabilities.js';
import type { TransactionScope } from '../../src/platform/database/transaction-scope.js';

let fixture: ProviderOperationFixture;
let scenario: OperationScenario;
beforeAll(async () => {
  fixture = await openProviderOperationFixture();
  scenario = await fixture.seed();
}, 30000);
beforeEach(() => {
  fixture.transport.payload = rawCapabilities({
    outgoing: { document: true, voice: true },
    max_document_bytes: 1024,
  });
  fixture.transport.unavailable = false;
});
afterAll(async () => {
  await fixture.close();
  expect(fixture.resources.cleanupRows.every((row) => row.rows === 0)).toBe(true);
}, 30000);

it('O01 manager receives one current document cell and real smaller byte limit', async () => {
  const token = fixture.issue(scenario);
  const result = await fixture.consume(token, await fixture.observe(token));
  expect(result.fact).toMatchObject({ operation: 'message.document', support: true });
  expect(result.byteLimit).toEqual({
    operation: 'message.document',
    direction: 'outgoing',
    bytes: 1024,
    provenance: 'advertised',
    source: 'max_document_bytes',
  });
  expect(result.availability).toBe('observed');
  expect(result.route.actorId).toBe(scenario.actor.actorId);
  expect(JSON.stringify(result)).not.toMatch(/credential|companyId|nativeAccountId|connectorId/);
});
it('O02 ordinary operation does not grant account-wide admin diagnostics', async () => {
  await expect(fixture.resources.open(scenario.actor, scenario.account.id)).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
});
it('O03 copied authorization fails before provider observation', async () => {
  const token = fixture.issue(scenario);
  const calls = fixture.transport.reads.length;
  await expect(
    fixture.facade.prepare(await fixture.request(token), { ...token }),
  ).rejects.toMatchObject({
    code: 'RESOURCE_UNAVAILABLE',
  });
  expect(fixture.transport.reads.length).toBe(calls);
});
it('O04 copied prepare token cannot read and genuine token is single use', async () => {
  const prepared = await fixture.prepare(fixture.issue(scenario));
  const calls = fixture.transport.reads.length;
  await expect(
    fixture.facade.observe({ ...prepared }, new AbortController().signal),
  ).rejects.toThrow();
  expect(fixture.transport.reads.length).toBe(calls);
  await fixture.facade.observe(prepared, new AbortController().signal);
  await expect(fixture.facade.observe(prepared, new AbortController().signal)).rejects.toThrow();
  expect(fixture.transport.reads.length).toBe(calls + 1);
});
it('O05 copied observation fails but genuine observation remains usable once', async () => {
  const token = fixture.issue(scenario);
  const observation = await fixture.observe(token);
  await expect(fixture.consume(token, { ...observation })).rejects.toThrow();
  expect((await fixture.consume(token, observation)).fact.support).toBe(true);
  await expect(fixture.consume(token, observation)).rejects.toThrow();
});
it('O06 concurrent consumption publishes exactly once', async () => {
  const token = fixture.issue(scenario);
  const observation = await fixture.observe(token);
  const results = await Promise.allSettled([
    fixture.consume(token, observation),
    fixture.consume(token, observation),
  ]);
  expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
});
const routeChanges: readonly { name: string; patch: Partial<ProviderOperationSnapshot> }[] = [
  { name: 'subject generation', patch: { dialogGeneration: 2 } },
  { name: 'assignment', patch: { assignmentVersion: 2 } },
  { name: 'conversation', patch: { conversationId: randomUUID() } },
  { name: 'chat kind', patch: { chatKind: 'group' } },
  { name: 'operation', patch: { operation: 'message.voice' } },
  { name: 'session', patch: { sessionId: randomUUID() } },
];
it.each(routeChanges)('O07 changed $name rejects late observation', async ({ patch }) => {
  const token = fixture.issue(scenario);
  const observation = await fixture.observe(token);
  fixture.change(token, patch);
  await expect(fixture.consume(token, observation)).rejects.toMatchObject({
    code: 'RESOURCE_UNAVAILABLE',
  });
});
it('O08 owner operation revoke rejects late observation', async () => {
  const token = fixture.issue(scenario);
  const observation = await fixture.observe(token);
  fixture.deny(token);
  await expect(fixture.consume(token, observation)).rejects.toMatchObject({
    code: 'RESOURCE_UNAVAILABLE',
  });
});
it.each([
  { name: 'tenant', patch: { tenantId: randomUUID() } },
  { name: 'actor', patch: { actorId: randomUUID() } },
  { name: 'account', patch: { accountId: randomUUID() } },
  { name: 'provider', patch: { provider: 'max' as const } },
])('O09 wrong $name owner binding fails before provider read', async ({ patch }) => {
  const token = fixture.issue(scenario, patch);
  const calls = fixture.transport.reads.length;
  await expect(fixture.prepare(token)).rejects.toThrow();
  expect(fixture.transport.reads.length).toBe(calls);
});
it('O10 real account disable rejects late result', async () => {
  const own = await fixture.seed();
  const token = fixture.issue(own);
  const observation = await fixture.observe(token);
  await fixture.resources.accounts.change(own.owner, own.account.id, {
    kind: 'set_enabled',
    enabled: false,
    expectedVersion: own.account.configVersion,
  });
  await expect(fixture.consume(token, observation)).rejects.toThrow();
}, 30000);
it('O11 real credential revocation rejects late result', async () => {
  const own = await fixture.seed();
  const token = fixture.issue(own);
  const observation = await fixture.observe(token);
  await fixture.resources.accounts.revoke(own.owner);
  await expect(fixture.consume(token, observation)).rejects.toThrow();
}, 30000);
it('O12 closed transaction cannot publish provider facts', async () => {
  const token = fixture.issue(scenario);
  const observation = await fixture.observe(token);
  const closed = await fixture.run(token, (scope) => Promise.resolve(scope));
  await expect(fixture.facade.consume(closed, token, observation)).rejects.toThrow();
});
it('O13 copied transaction cannot publish provider facts', async () => {
  const token = fixture.issue(scenario);
  const observation = await fixture.observe(token);
  await fixture.run(token, (scope) =>
    expect(fixture.facade.consume({ ...scope }, token, observation)).rejects.toThrow(),
  );
});
it.each([false, null])(
  'O14 support %s stays distinct from known numeric limit',
  async (support) => {
    fixture.transport.payload = rawCapabilities({
      outgoing: { document: support },
      max_document_bytes: 17,
    });
    const token = fixture.issue(scenario);
    const result = await fixture.consume(token, await fixture.observe(token));
    expect(result.fact.support).toBe(support);
    expect(result.byteLimit.bytes).toBe(17);
  },
);
it('O15 group unknown does not inherit direct document support', async () => {
  const token = fixture.issue(scenario, { chatKind: 'group' });
  const result = await fixture.consume(token, await fixture.observe(token));
  expect(result.fact.support).toBeNull();
});
it('O16 provider outage returns unknown support and bytes without durable false', async () => {
  const token = fixture.issue(scenario);
  fixture.transport.unavailable = true;
  const result = await fixture.consume(token, await fixture.observe(token));
  expect(result.availability).toBe('provider_unavailable');
  expect(result.fact.support).toBeNull();
  expect(result.byteLimit.bytes).toBeNull();
});
it('O17 unreviewed voice has no invented limit despite true support', async () => {
  const token = fixture.issue(scenario, { operation: 'message.voice' });
  const result = await fixture.consume(token, await fixture.observe(token));
  expect(result.fact.support).toBe(true);
  expect(result.byteLimit).toMatchObject({ bytes: null, provenance: 'unknown', source: null });
});
it('O18 missing registration and second registration fail closed', () => {
  const registration = new ProviderOperationRegistration();
  const scope: TransactionScope = { tenantId: randomUUID(), operationId: randomUUID(), locks: [] };
  expect(() => registration.load(scope, {})).toThrow();
  expect(() => {
    registration.register(fixture);
  }).toThrow();
  expect(() => {
    fixture.registration.register(fixture);
  }).toThrow();
});
it.each([
  { bytes: 0, expected: 0 },
  { bytes: 23, expected: 23 },
  { bytes: null, expected: null },
])(
  'O19 wire document limit $bytes is preserved without default invention',
  async ({ bytes, expected }) => {
    const transport = new SyntheticCapabilityTransport();
    transport.payload = rawCapabilities({
      max_document_bytes: bytes,
      outgoing: { document: true },
    });
    const result = await new ProviderContractAdapter(transport, [
      context('message.document'),
    ]).readCapabilities(boundAccount(), new AbortController().signal);
    expect(result.status).toBe('observed');
    if (result.status !== 'observed') throw new Error('Expected observation');
    expect(result.mediaLimits?.find((item) => item.operation === 'message.document')?.bytes).toBe(
      expected,
    );
  },
);
it.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1, '17'])(
  'O20 malformed byte value %s invalidates observation',
  async (bytes) => {
    const transport = new SyntheticCapabilityTransport();
    transport.payload = rawCapabilities({ max_document_bytes: bytes });
    const result = await new ProviderContractAdapter(transport, [context()]).readCapabilities(
      boundAccount(),
      new AbortController().signal,
    );
    expect(result.status).toBe('invalid_observation');
  },
);
it('O21 exact reviewed WA voice ceiling is separate from document bytes and support', async () => {
  const transport = new SyntheticCapabilityTransport();
  transport.payload = rawCapabilities({
    max_document_bytes: 50 * 1024 * 1024,
    outgoing: { voice: false },
  });
  const adapter = new ProviderContractAdapter(transport, [context('message.voice')]);
  const result = await adapter.readCapabilities(
    boundAccount({
      provider: 'whatsapp',
      profile: 'v3:c5148946340d06c9549ea3a539daab723c88fad5:whatsapp',
    }),
    new AbortController().signal,
  );
  if (result.status !== 'observed') throw new Error('Expected observation');
  expect(result.facts[0]?.support).toBe(false);
  expect(result.mediaLimits?.find((item) => item.operation === 'message.voice')).toMatchObject({
    bytes: 16 * 1024 * 1024,
    provenance: 'source_preservation',
    source: 'D05-r3:WA-voice16MiB:c514894',
  });
});
