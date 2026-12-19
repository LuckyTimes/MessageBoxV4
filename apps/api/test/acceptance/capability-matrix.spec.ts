import {
  MessageBoxCapabilityChatKind,
  MessageBoxCapabilityDirection,
  MessageBoxCapabilityOperation,
  MessageBoxProvider,
  MessageBoxProviderAccountHealthResponse,
  MessageBoxProviderAccountHealthWithHistoryResponse,
  MessageBoxProviderCapabilitiesResponse,
} from '@app/contracts';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { context, rawCapabilities, readFacts } from '../fixtures/provider-capabilities.fixture.js';
import {
  openProviderContractHttpFixture,
  type HttpAccount,
  type ProviderContractHttpFixture,
} from '../fixtures/provider-contract-http.js';

const providers = ['telegram', 'whatsapp', 'max'] as const;
const directions = ['incoming', 'outgoing'] as const;
const wireStates = [
  { label: 'true', field: { text: true }, support: true, presence: 'explicit' },
  { label: 'false', field: { text: false }, support: false, presence: 'explicit' },
  { label: 'null', field: { text: null }, support: null, presence: 'explicit' },
  { label: 'absent', field: {}, support: null, presence: 'absent' },
] as const;
const directionalCases = providers.flatMap((provider) =>
  directions.flatMap((direction) => wireStates.map((state) => ({ provider, direction, ...state }))),
);

it.each(directionalCases)(
  'QA-029 $provider direct $direction text raw $label keeps its independent decision',
  async ({ provider, direction, field, support, presence }) => {
    const opposite = direction === 'incoming' ? 'outgoing' : 'incoming';
    const oppositeSupport = support !== true;
    const selected = context('message.text', direction);
    const other = context('message.text', opposite);

    const facts = await readFacts(
      rawCapabilities({ [direction]: field, [opposite]: { text: oppositeSupport } }),
      [selected, other],
      { provider, profile: 'v3:c5148946340d06c9549ea3a539daab723c88fad5:' + provider },
    );

    expect(facts).toMatchObject([
      {
        ...selected,
        support,
        advertisedSupport: support,
        preservationSupport: true,
        presence,
        readiness: 'unknown',
      },
      { ...other, support: oppositeSupport, presence: 'explicit', readiness: 'unknown' },
    ]);
  },
);

it.each([
  { provider: 'telegram', support: true, presence: 'legacy', provenance: 'legacy_profile' },
  { provider: 'whatsapp', support: true, presence: 'legacy', provenance: 'legacy_profile' },
  { provider: 'max', support: null, presence: 'absent', provenance: 'unknown' },
] as const)(
  'QA-029 $provider absent maps use only reviewed direct outgoing document fallback',
  async ({ provider, support, presence, provenance }) => {
    const reviewedProfile = 'v3:c5148946340d06c9549ea3a539daab723c88fad5:' + provider;
    const contexts = [
      context('message.document', 'outgoing'),
      context('message.document', 'incoming'),
      context('message.document', 'outgoing', 'group'),
    ];
    const payload = rawCapabilities();
    const reviewed = await readFacts(payload, contexts, { provider, profile: reviewedProfile });
    const unreviewed = await readFacts(payload, contexts, { provider, profile: 'unreviewed' });

    expect(reviewed).toMatchObject([
      { support, presence, provenance },
      { support: null, presence: 'absent' },
      { support: null, presence: 'absent' },
    ]);
    expect(unreviewed).toMatchObject([
      { support: null, presence: 'absent', provenance: 'unknown' },
      { support: null, presence: 'absent', provenance: 'unknown' },
      { support: null, presence: 'absent', provenance: 'unknown' },
    ]);
  },
);

it.each([
  { provider: 'telegram', selected: context('message.image', 'incoming'), support: false },
  {
    provider: 'whatsapp',
    selected: context('message.text', 'outgoing', 'group'),
    support: null,
  },
  { provider: 'max', selected: context('message.image', 'outgoing'), support: false },
] as const)(
  'QA-029 $provider $selected.chatKind $selected.direction clamps advertised support to $support',
  async ({ provider, selected, support }) => {
    const facts = await readFacts(
      rawCapabilities({ incoming: { image: true }, outgoing: { image: true, text: true } }),
      [selected],
      { provider, profile: 'unreviewed' },
    );

    expect(facts).toMatchObject([
      { ...selected, support, preservationSupport: support, advertisedSupport: true },
    ]);
  },
);

const supportValue = z.boolean().nullable();
const inventory = z.object({
  cells: z.array(
    z.object({
      id: z.string(),
      capability: z.string(),
      provider: MessageBoxProvider,
      operation: z.string(),
      chatKind: MessageBoxCapabilityChatKind,
      direction: MessageBoxCapabilityDirection,
      v3: z.object({ preservationSupport: supportValue }),
      v4: z.object({
        observed: z.object({
          layer: z.enum(['synthetic capability projection', 'application_authority']),
          raw: z.object({
            field: z.string().nullable().optional(),
            presence: z.enum(['present', 'absent', 'unmapped', 'not_applicable']),
            value: supportValue.optional(),
          }),
          advertisedSupport: supportValue,
          support: supportValue,
          presence: z.enum(['explicit', 'absent', 'legacy']).optional(),
          provenance: z.enum(['advertised', 'unknown', 'legacy_profile']).optional(),
        }),
      }),
    }),
  ),
});
const publishedMatrix = new URL(
  '../../../../docs/acceptance/capability-matrix-evidence.json',
  import.meta.url,
);
const projected = inventory
  .parse(JSON.parse(readFileSync(publishedMatrix, 'utf8')))
  .cells.filter(({ v4 }) => v4.observed.layer === 'synthetic capability projection');
const explicitWire = new Map(
  providers.map((provider) => [
    provider,
    {
      direct: new Map<string, boolean | null>(),
      incoming: new Map<string, boolean | null>(),
      outgoing: new Map<string, boolean | null>(),
    },
  ]),
);
for (const { provider, v4 } of projected) {
  const { field, presence, value } = v4.observed.raw;
  if (presence !== 'present') continue;
  if (!field || value === undefined) throw new Error('Missing explicit fixture field');
  const wire = explicitWire.get(provider);
  if (!wire) throw new Error('Unknown fixture provider');
  const [first, nested] = field.split('.', 2);
  const fields = first === 'incoming' || first === 'outgoing' ? wire[first] : wire.direct;
  const name = nested ?? field;
  if (fields.has(name) && fields.get(name) !== value) throw new Error('Conflicting fixture values');
  fields.set(name, value);
}

for (const { id, capability, provider, operation, direction, chatKind, v3, v4 } of projected) {
  it(id + ' projects the pinned synthetic wire', async () => {
    const wire = explicitWire.get(provider);
    if (!wire) throw new Error('Unknown fixture provider');
    const payload = rawCapabilities({
      ...Object.fromEntries(wire.direct),
      ...(wire.incoming.size ? { incoming: Object.fromEntries(wire.incoming) } : {}),
      ...(wire.outgoing.size ? { outgoing: Object.fromEntries(wire.outgoing) } : {}),
    });
    const capabilityContext = context(
      MessageBoxCapabilityOperation.parse(operation),
      direction,
      chatKind,
    );
    const { advertisedSupport, support, presence, provenance } = v4.observed;

    const facts = await readFacts(payload, [capabilityContext], {
      provider,
      profile: 'v3:c5148946340d06c9549ea3a539daab723c88fad5:' + provider,
    });

    expect(facts).toMatchObject([
      {
        ...capabilityContext,
        advertisedSupport,
        support,
        preservationSupport: v3.preservationSupport,
        presence,
        provenance,
        readiness: 'unknown',
      },
    ]);
    expect(facts[0]?.obligationIds).toContain(capability);
  });
}

async function capabilities(fixture: ProviderContractHttpFixture, account: HttpAccount) {
  const response = await fixture.request(account);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  return MessageBoxProviderCapabilitiesResponse.parse(await response.json());
}

describe('QA-029 authenticated diagnostics', () => {
  let http: ProviderContractHttpFixture | undefined;
  beforeAll(async () => {
    http = await openProviderContractHttpFixture('http');
    await http.startNative();
    await http.startApplication();
    await http.listenApplication();
  }, 30_000);
  afterAll(async () => {
    await http?.closeData();
    expect(http?.resources.cleanupRows.every(({ rows }) => rows === 0)).toBe(true);
  }, 30_000);

  it.each(providers)(
    'UI-035 %s health keeps unobserved history unknown',
    async (provider) => {
      if (!http) throw new Error('Isolated HTTP fixture missing');
      const { account, scenario } = await http.seed(provider);
      const route = http.origin + '/api/v1/provider-accounts/' + account.id + '/health';
      const headers = { Cookie: 'mb_session=' + scenario.cookie };

      const legacy = await fetch(route, { headers });
      const refresh = await fetch(route + '?include=history', { headers });

      expect(legacy.status).toBe(200);
      expect(refresh.status).toBe(200);
      expect(refresh.headers.get('cache-control')).toBe('no-store');
      const { history, ...health } = MessageBoxProviderAccountHealthWithHistoryResponse.parse(
        await refresh.json(),
      );
      expect(health).toMatchObject({ accountId: account.id, provider });
      expect(MessageBoxProviderAccountHealthResponse.parse(await legacy.json())).toEqual(health);
      expect(history).toEqual({ freshness: 'unknown', state: null, observedAt: null });
    },
    30_000,
  );

  it.each([
    { provider: 'telegram', neighbor: 'whatsapp' },
    { provider: 'whatsapp', neighbor: 'max' },
    { provider: 'max', neighbor: 'telegram' },
  ] as const)(
    'QA-029 $provider outage and recovery isolate a same-provider account and $neighbor',
    async ({ provider, neighbor }) => {
      if (!http) throw new Error('Isolated HTTP fixture missing');
      const failing = await http.seed(provider);
      const sameProvider = await http.seed(provider);
      const otherProvider = await http.seed(neighbor);
      const before = http.methods.length;

      http.modes.set(failing.account.id, 'outage');
      const outage = await capabilities(http, failing);
      const same = await capabilities(http, sameProvider);
      const other = await capabilities(http, otherProvider);
      const foreign = await http.request(failing, { id: sameProvider.account.id });
      const readiness = await fetch(http.origin + '/api/health/ready');
      http.modes.set(failing.account.id, 'ok');
      const recovered = await capabilities(http, failing);

      expect(outage).toMatchObject({
        availability: 'provider_unavailable',
        observation: 'not_observed',
        diagnostic: { httpStatus: 503 },
      });
      const outgoingText = {
        operation: 'message.text',
        chatKind: 'direct',
        direction: 'outgoing',
        preservationSupport: true,
      };
      expect(outage.facts).toContainEqual(
        expect.objectContaining({ ...outgoingText, support: null, presence: 'unobserved' }),
      );
      expect(same).toMatchObject({ accountId: sameProvider.account.id, observation: 'observed' });
      expect(other).toMatchObject({ accountId: otherProvider.account.id, observation: 'observed' });
      expect(foreign.status).toBe(404);
      expect(readiness.status).toBe(200);
      expect(await readiness.json()).toEqual({ status: 'ready' });
      expect(recovered.facts).toContainEqual(
        expect.objectContaining({ ...outgoingText, support: true, presence: 'explicit' }),
      );
      expect(http.methods.slice(before)).toEqual(['GET', 'GET', 'GET', 'GET']);
    },
    30_000,
  );
});
