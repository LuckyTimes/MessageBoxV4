import { runInboundCases } from './provider-inbound-cases.js';
import { runDeliveryCases } from './provider-outbound-delivery-cases.js';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import {
  openGatewayFixture,
  type GatewayFixture,
  type GatewayScenario,
} from '../fixtures/provider-outbound-gateway.fixture.js';
import {
  ProviderOutboundRegistration,
  ProviderDispatchOwnerRegistration,
} from '#modules/connections';
let fixture: GatewayFixture;
let scenario: GatewayScenario;
const cases: { name: string; run: () => void | Promise<void> }[] = [];
function it(name: string, run: () => void | Promise<void>): void {
  cases.push({ name, run });
}
function expect(actual: unknown): {
  toBe(expected: unknown): void;
  toBeGreaterThan(expected: number): void;
} {
  return {
    toBe: (expected) => {
      assert.equal(actual, expected);
    },
    toBeGreaterThan: (expected) => {
      assert.ok(typeof actual === 'number' && actual > expected);
    },
  };
}
it('G01 actual production module shares one fixed backend and owner registry', () => {
  expect(fixture.app.get(ProviderOutboundRegistration)).toBe(
    fixture.app.get(ProviderDispatchOwnerRegistration),
  );
});
it('G02 real current account, genuine identity admission and private GET support reach one controlled send', async () => {
  const before = fixture.state.sends;
  const result = await fixture.send(scenario);
  expect(result.kind).toBe('accepted');
  expect(fixture.state.sends).toBe(before + 1);
  expect(fixture.state.capabilityReads).toBeGreaterThan(0);
});
it('G03 false current support denies native initiation despite a ready controlled backend', async () => {
  fixture.state.support = false;
  const before = fixture.state.sends;
  try {
    expect(
      (
        await fixture.send({
          ...scenario,
          record: {
            ...scenario.record,
            dispatchAdmissionId: crypto.randomUUID(),
            claimId: crypto.randomUUID(),
          },
        })
      ).kind,
    ).toBe('not_initiated');
    expect(fixture.state.sends).toBe(before);
  } finally {
    fixture.state.support = true;
  }
});
it('G04 provider unknown stays unknown without a second native send', async () => {
  fixture.state.outcome = 'unknown';
  const fresh = await fixture.seed();
  const before = fixture.state.sends;
  try {
    expect((await fixture.send(fresh)).kind).toBe('unknown');
    expect(fixture.state.sends).toBe(before + 1);
  } finally {
    fixture.state.outcome = 'accepted';
  }
});
it('G05 genuine account disable fences subsequent egress and preserves the native count', async () => {
  const other = await fixture.seed();
  await fixture.disable(other);
  const before = fixture.state.sends;
  expect((await fixture.send(other)).kind).toBe('not_initiated');
  expect(fixture.state.sends).toBe(before);
});
it('G06 a copied session handle cannot consume a real dispatch admission', async () => {
  const request = await fixture.request(scenario);
  const before = fixture.state.sends;
  await fixture.runner.withSessionLocks(request, async (handle) => {
    const token = fixture.issuer.seal(handle, scenario.record);
    const result = await fixture.gateway.dispatch(
      request,
      { ...handle },
      token,
      new AbortController().signal,
    );
    expect(result.kind).toBe('not_initiated');
  });
  expect(fixture.state.sends).toBe(before);
});
it('G07 a genuine different actor or tenant request cannot reauthorize a sealed native route', async () => {
  const other = await fixture.seed();
  const request = await fixture.request(scenario);
  const foreign = await fixture.request(other);
  const before = fixture.state.sends;
  await fixture.runner.withSessionLocks(request, async (handle) => {
    const token = fixture.issuer.seal(handle, scenario.record);
    expect(
      (await fixture.gateway.dispatch(foreign, handle, token, new AbortController().signal)).kind,
    ).toBe('not_initiated');
  });
  expect(fixture.state.sends).toBe(before);
});
it('G08 actual Media byte authority is required even when attachment metadata is structurally valid', async () => {
  const attachment = {
    ...scenario.record,
    payload: {
      operation: 'message.voice' as const,
      text: null,
      attachmentId: crypto.randomUUID(),
      messageAttachmentId: crypto.randomUUID(),
      sha256: 'd'.repeat(64),
      bytes: 100,
      durationSeconds: 1,
      mimeType: 'audio/ogg',
    },
  };
  const before = fixture.state.sends;
  expect((await fixture.send({ ...scenario, record: attachment })).kind).toBe('not_initiated');
  expect(fixture.state.sends).toBe(before);
});

export async function runGatewayCases(): Promise<void> {
  fixture = await openGatewayFixture();
  const results: { name: string; passed: boolean }[] = [];
  try {
    scenario = await fixture.seed();
    for (const test of cases) {
      await test.run();
      results.push({ name: test.name, passed: true });
    }
    results.push(...(await runDeliveryCases(fixture)));
    results.push(...(await runInboundCases(fixture)));
  } finally {
    await fixture.close();
  }
  process.stdout.write(JSON.stringify(results));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await runGatewayCases();
