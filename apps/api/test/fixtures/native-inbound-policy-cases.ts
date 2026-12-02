import assert from 'node:assert/strict';
import { NativeInboundServiceFacade, type NativeInboundServiceRequest } from '#modules/access';
import { NativeAccountServiceAdmission } from '#platform/database/native-account-service';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { SourceHarness } from './provider-inbound-source.fixture.js';
import { openGatewayFixture } from './provider-outbound-gateway.fixture.js';
import { serviceRequest, type ServiceContext } from './native-account-service-cases.js';
import {
  targetCases,
  memberBoundaries,
  foreignProofCases,
} from './native-inbound-policy-boundaries.js';
import { policyLifecycleCases } from './native-inbound-policy-lifecycle.js';
import { policyLockCases } from './native-inbound-policy-locks.js';

export interface PolicyContext extends ServiceContext {
  readonly policy: NativeInboundServiceFacade;
}
export function policyRequest(
  c: PolicyContext,
  operation: NativeInboundServiceRequest['operation'] = 'ingest',
): NativeInboundServiceRequest {
  return { operation, target: c.bridge.resolve(c.proof) };
}
export async function freshPolicyContext(c: PolicyContext): Promise<PolicyContext> {
  const scenario = await c.h.gateway.seed();
  const ref = c.h.source.reference(await c.h.origin(scenario));
  const proof = await c.h.source.privateIssuer().renew(ref);
  return { ...c, scenario, ref, proof };
}
async function allowed(c: PolicyContext): Promise<void> {
  for (const operation of ['poll', 'ingest', 'committed_readback', 'ack'] as const) {
    await c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
      const request = policyRequest(c, operation);
      const permission = await c.policy.authorize(scope, c.proof, request);
      const checked = await c.policy.revalidate(scope, permission, request);
      assert.equal(checked.principal, c.bridge.resolve(c.proof));
      assert.equal(checked.operation, operation);
      assert.equal(checked.purpose, 'native_account_inbound');
      assert(Object.isFrozen(checked));
      for (const candidate of [
        {},
        { ...permission },
        JSON.parse(JSON.stringify(permission)),
        checked,
        c.proof,
      ]) {
        await assert.rejects(c.policy.revalidate(scope, candidate, request));
      }
      for (const other of ['poll', 'ingest', 'committed_readback', 'ack'] as const) {
        if (other !== operation)
          await assert.rejects(
            c.policy.revalidate(scope, permission, { ...request, operation: other }),
          );
      }
    });
    c.results.push(
      'actual production DI/PG ' +
        operation +
        ': current scoped permission; forged facts/operation substitution denied',
    );
  }
}
async function scopes(c: PolicyContext): Promise<void> {
  const request = policyRequest(c);
  let closed: TransactionScope | undefined;
  let permission: unknown;
  await c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
    closed = scope;
    permission = await c.policy.authorize(scope, c.proof, request);
    await assert.rejects(c.policy.authorize({ ...scope }, c.proof, request));
    for (const proof of [
      {},
      { ...c.proof },
      JSON.parse(JSON.stringify(c.proof)),
      c.ref,
      c.scenario.actor.cookie,
    ]) {
      await assert.rejects(c.policy.authorize(scope, proof, request));
    }
    const another = await c.h.source.privateIssuer().issue(scope, c.ref);
    await assert.rejects(
      c.policy.authorize(scope, another, { ...request, target: c.bridge.resolve(another) }),
    );
  });
  assert(closed);
  await assert.rejects(c.policy.revalidate(closed, permission, request));
  await c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
    await assert.rejects(c.policy.revalidate(scope, permission, request));
  });
  await c.h.gateway.runner.run(await c.h.gateway.request(c.scenario), async (scope) => {
    await assert.rejects(c.policy.authorize(scope, c.proof, request));
  });
  for (const rank of [10, 20]) {
    const input = serviceRequest(c);
    let worked = false;
    await assert.rejects(
      c.h.gateway.runner.run(
        { ...input, locks: input.locks.filter((lock) => lock.rank !== rank) },
        () => {
          worked = true;
          return Promise.resolve();
        },
      ),
    );
    assert.equal(worked, false);
  }
  c.results.push(
    'copied/closed/foreign scope; human/wrong-lineage actor; forged/copied/serialized/wrong-purpose proof; missing T10/T20 deny',
  );
}
export async function runNativeInboundPolicyCases(): Promise<string[]> {
  const gateway = await openGatewayFixture();
  try {
    const h = new SourceHarness(gateway);
    const scenario = await gateway.seed();
    const ref = h.source.reference(await h.origin(scenario));
    const proof = await h.source.privateIssuer().renew(ref);
    const c: PolicyContext = {
      h,
      scenario,
      ref,
      proof,
      bridge: gateway.app.get(NativeAccountServiceAdmission),
      policy: gateway.app.get(NativeInboundServiceFacade),
      results: [],
    };
    await allowed(c);
    await targetCases(c);
    await scopes(c);
    await foreignProofCases(c);
    await memberBoundaries(c);
    await policyLifecycleCases(c);
    await policyLockCases(c);
    return c.results;
  } finally {
    await gateway.close();
  }
}
