import { serviceReceiptCases } from './native-account-service-receipt.js';
import { serviceRollbackCases } from './native-account-service-rollback.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { NativeAccountServiceAdmission } from '#platform/database/native-account-service';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import type { TransactionRequest } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { SourceHarness } from './provider-inbound-source.fixture.js';
import { openGatewayFixture, type GatewayScenario } from './provider-outbound-gateway.fixture.js';
import { serviceLockCases } from './native-account-service-locks.js';
import { serviceLifecycleCases } from './native-account-service-lifecycle.js';

export interface ServiceContext {
  readonly h: SourceHarness;
  readonly bridge: NativeAccountServiceAdmission;
  readonly scenario: GatewayScenario;
  readonly ref: object;
  readonly proof: object;
  readonly results: string[];
}
export function serviceRequest(
  c: ServiceContext,
  admission: unknown = c.proof,
): TransactionRequest {
  const principal = c.bridge.resolve(c.proof);
  const tenantId = principal.origin.tenantId;
  return {
    admission,
    operationId: randomUUID(),
    locks: [
      { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId,
        resourceId: principal.origin.accountId,
        mode: 'shared',
      },
    ],
  };
}
export function serviceDatabase(c: ServiceContext, scope: TransactionScope): DatabaseConnection {
  const principal = c.bridge.resolve(c.proof);
  return c.h.gateway.app.get<TenantDatabase>(DATABASE).resolve(scope, {
    tenantId: principal.origin.tenantId,
    actorId: principal.principalId,
  });
}
async function admissionCases(c: ServiceContext): Promise<void> {
  const { h, bridge, proof, scenario, results } = c;
  const runner = h.gateway.runner;
  await runner.run(serviceRequest(c), async (scope) => {
    const principal = await bridge.revalidate(scope, proof);
    assert.equal(principal, h.facade.resolve(proof));
    assert.equal(principal.kind, 'native_account_service');
    const binding = runner.assertActive(
      scope,
      scope.locks[0] ??
        (() => {
          throw Error();
        })(),
    );
    assert.equal(binding.actorId, principal.principalId);
    assert.notEqual(binding.actorId, scenario.actor.actorId);
    assert.equal(
      (
        await serviceDatabase(c, scope).execute(
          sql`SELECT current_setting('messagebox.tenant_id') AS tenant`,
        )
      ).rows[0]?.['tenant'],
      scenario.actor.tenantId,
    );
  });
  results.push(
    'genuine production DI/PG bootstrap without cookie and service binding/current bridge',
  );
  await rejectedAdmissionCases(c);
}
async function rejectedAdmissionCases(c: ServiceContext): Promise<void> {
  const { h, bridge, proof, ref, scenario, results } = c;
  const runner = h.gateway.runner;
  for (const candidate of [
    {},
    { ...proof },
    JSON.parse(JSON.stringify(proof)),
    scenario.actor.cookie,
    ref,
  ]) {
    assert.equal(bridge.owns(candidate), false);
    await assert.rejects(runner.run(serviceRequest(c, candidate), () => Promise.resolve()));
  }
  results.push('copied/serialized/forged/cookie/native-reference are not service authority');
  for (const candidate of [{}, { ...ref }, h.other.reference(h.facade.resolve(proof).origin)]) {
    await assert.rejects(h.source.privateIssuer().renew(candidate));
  }
  results.push('bootstrap rejects invented/copied/foreign-source private references');
  const request = serviceRequest(c);
  for (const locks of [
    request.locks.filter((lock) => lock.rank === 10),
    request.locks.filter((lock) => lock.rank === 20),
    request.locks.map((lock) => ({ ...lock, tenantId: randomUUID() })),
    request.locks.map((lock) => (lock.rank === 20 ? { ...lock, resourceId: randomUUID() } : lock)),
  ]) {
    await assert.rejects(runner.run({ ...request, locks }, () => Promise.resolve()));
  }
  results.push('missing T10/T20 and foreign tenant/account locks deny before work');
  let closed: TransactionScope | undefined;
  await runner.run(request, (scope) => {
    closed = scope;
    return Promise.resolve();
  });
  assert(closed);
  await assert.rejects(bridge.revalidate(closed, proof));
  await runner.run(await h.gateway.request(scenario), async (scope) => {
    await assert.rejects(bridge.revalidate(scope, proof));
  });
  results.push('closed and genuine human wrong-actor scopes cannot use service bridge');
  await runner.withSessionLocks(request, (handle) =>
    runner.runWithSessionLocks(handle, request, async (scope) => {
      await bridge.revalidate(scope, proof);
    }),
  );
  results.push('session checkout preserves distinct service admission');
}
async function rollback(c: ServiceContext): Promise<void> {
  const { h, results, ref } = c;
  const old = await h.gateway.auth.database.admin.query<{ name: string }>(
    'SELECT name FROM connections.accounts WHERE id=$1',
    [c.scenario.record.accountId],
  );
  await assert.rejects(
    h.gateway.runner.run(serviceRequest(c), async (scope) => {
      await serviceDatabase(c, scope).execute(
        sql`UPDATE connections.accounts SET name='must rollback' WHERE id=${c.scenario.record.accountId}`,
      );
      h.source.stopped = true;
    }),
  );
  h.source.stopped = false;
  const after = await h.gateway.auth.database.admin.query<{ name: string }>(
    'SELECT name FROM connections.accounts WHERE id=$1',
    [c.scenario.record.accountId],
  );
  assert.deepEqual(after.rows, old.rows);
  results.push('stopped before COMMIT rejects and rolls back actual staged SQL');
  h.source.stopAtRead = h.source.reads + 6;
  await assert.rejects(h.source.privateIssuer().renew(ref));
  h.source.stopAtRead = Infinity;
  results.push('bootstrap final revalidation failure never publishes a renewable proof');
  const renewal = await h.source.privateIssuer().renew(ref);
  assert.notEqual(renewal, c.proof);
  await h.gateway.runner.run(serviceRequest(c, renewal), async (scope) => {
    await c.bridge.revalidate(scope, renewal);
  });
  results.push('fresh source renewal after rejection succeeds independently');
}
export async function runNativeServiceCases(): Promise<string[]> {
  const gateway = await openGatewayFixture();
  try {
    const h = new SourceHarness(gateway);
    const scenario = await gateway.seed();
    const ref = h.source.reference(await h.origin(scenario));
    // Seed reads use a human fixture driver; the production issuance/admission below never does.
    const proof = await h.source.privateIssuer().renew(ref);
    const c: ServiceContext = {
      h,
      scenario,
      ref,
      proof,
      bridge: gateway.app.get(NativeAccountServiceAdmission),
      results: [],
    };
    await admissionCases(c);
    await rollback(c);
    await serviceRollbackCases(c);
    await serviceLifecycleCases(c);
    await serviceLockCases(c);
    await serviceReceiptCases(c);
    return c.results;
  } finally {
    await gateway.close();
  }
}
