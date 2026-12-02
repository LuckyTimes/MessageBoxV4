import assert from 'node:assert/strict';
import { guardSynthetic, compareOutcomes } from './messagebox-canonical.mjs';

const revision = 'c5148946340d06c9549ea3a539daab723c88fad5';
const run = process.env.RUN_ID;
const seed = process.env.SEED;
for (const version of ['v3', 'v4']) {
  guardSynthetic({
    root: process.cwd(),
    seed,
    run,
    version,
    family: 'differential',
    url: 'http://web:8080', // Guard input only. The runner has no network.
    store: `memory:${run}:${version}`,
  });
}

const { outgoingCapability } = await import('./v3-capabilities.ts');
const { isReviewedLegacyProfile, observeCapability } = await import('./v4-provider-contract.ts');

const legacy = { documents: true, voice_messages: true };
const scenarios = [
  // The first six assertions are the outgoingCapability cases from V3 capabilities.test.tsx.
  ['legacy-document', 'document', legacy, true],
  ['legacy-voice', 'voice', legacy, true],
  ['legacy-text', 'text', legacy, true],
  ['explicit-document-false', 'document', { ...legacy, outgoing: { document: false } }, false],
  ['explicit-missing-voice', 'voice', { ...legacy, outgoing: { document: true } }, null],
  ['explicit-text-null', 'text', { ...legacy, outgoing: { text: null } }, null],
  ['legacy-document-false', 'document', { documents: false }, false],
  ['legacy-voice-null', 'voice', { voice_messages: null }, null],
  ['legacy-voice-absent', 'voice', {}, null],
  ['explicit-voice-true', 'voice', { outgoing: { voice: true } }, true],
  ['explicit-voice-false', 'voice', { ...legacy, outgoing: { voice: false } }, false],
  ['explicit-document-null', 'document', { ...legacy, outgoing: { document: null } }, null],
  ['explicit-empty-text', 'text', { outgoing: {} }, null],
  ['incoming-does-not-fill-outgoing', 'text', { incoming: { text: true }, outgoing: {} }, null],
];
const providers = ['telegram', 'whatsapp'];
const inputs = providers.flatMap((provider) =>
  scenarios.map(([id, kind, payload, expected]) => ({
    input: {
      id: `${provider}:${id}`,
      command: 'observe-outgoing',
      provider,
      kind,
      chatKind: 'direct',
      seed,
    },
    payload,
    expected,
  })),
);

function replay({ input, payload }, version) {
  const providerRequests = [];
  const store = new Map([[input.id, structuredClone(payload)]]);
  const before = structuredClone([...store]);
  const response = () => {
    providerRequests.push({ operation: 'read-capabilities', provider: input.provider });
    return structuredClone(store.get(input.id));
  };
  const { incoming, outgoing, ...flags } = response();
  const observed =
    version === 'v3'
      ? outgoingCapability({ ...flags, incoming, outgoing }, input.kind)
      : observeCapability(
          { flags, incoming, outgoing },
          { operation: `message.${input.kind}`, direction: 'outgoing', chatKind: input.chatKind },
          isReviewedLegacyProfile({
            provider: input.provider,
            profile: `v3:${revision}:${input.provider}`,
          }),
        ).support;
  assert.deepEqual([...store], before);
  return {
    input: { ...input, capabilityResponse: payload },
    outcome: { advertisedSupport: observed },
    acl: 'not_exercised',
    dataEffects: [],
    providerRequests,
  };
}

const cases = inputs.map((scenario) => {
  const v3 = replay(scenario, 'v3');
  const v4 = replay(scenario, 'v4');
  const comparison = compareOutcomes(v3, v4);
  const expected = scenario.expected;
  const matchesExpected =
    v3.outcome.advertisedSupport === expected && v4.outcome.advertisedSupport === expected;
  return { ...comparison, expected, status: matchesExpected ? comparison.status : 'FAIL' };
});
assert.ok(cases.length > 0);
assert.equal(new Set(cases.map(({ v3 }) => v3.input.id)).size, cases.length);

const v3 = cases[0].v3;
const v4 = cases[0].v4;
const controls = {
  outcome: { advertisedSupport: false },
  acl: 'unexpected',
  dataEffects: [{ write: true }],
  providerRequests: [],
};
for (const [key, value] of Object.entries(controls)) {
  assert.deepEqual(compareOutcomes(v3, { ...v4, [key]: value }).differences, [key]);
}
const failed = cases.filter(({ status }) => status !== 'PASS').length;
process.stdout.write(
  JSON.stringify(
    {
      task: 'MB4-021',
      criterion: 'QA-044',
      scope: 'read-only outgoing capability observations; fake provider stimulus recorder',
      run,
      seed,
      revision,
      node: process.version,
      selected: inputs.length,
      executed: cases.length,
      failed,
      skipped: 0,
      status: failed ? 'FAIL' : 'PASS',
      comparatorNegativeControls: Object.keys(controls),
      stores: [`memory:${run}:v3`, `memory:${run}:v4`],
      cases,
    },
    null,
    2,
  ) + '\n',
);
process.exitCode = failed ? 1 : 0;
