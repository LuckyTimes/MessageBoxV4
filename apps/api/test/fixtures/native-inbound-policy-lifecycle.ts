import assert from 'node:assert/strict';
import { sql, type SQL } from 'drizzle-orm';
import { serviceRequest, serviceDatabase } from './native-account-service-cases.js';
import {
  freshPolicyContext,
  policyRequest,
  type PolicyContext,
} from './native-inbound-policy-cases.js';

async function row(c: PolicyContext): Promise<unknown> {
  return (
    await c.h.gateway.auth.database.admin.query(
      'SELECT name,enabled,archived,native_connected,account_generation,config_version,resource_revision FROM connections.accounts WHERE id=$1',
      [c.scenario.record.accountId],
    )
  ).rows;
}
async function sourceFences(base: PolicyContext): Promise<void> {
  for (const operation of ['poll', 'ingest', 'committed_readback', 'ack'] as const) {
    const c = await freshPolicyContext(base);
    const request = policyRequest(c, operation);
    const before = await row(c);
    await assert.rejects(
      c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
        const permission = await c.policy.authorize(scope, c.proof, request);
        await serviceDatabase(c, scope).execute(
          sql`UPDATE connections.accounts SET name='policy rollback' WHERE id=${c.scenario.record.accountId}`,
        );
        c.h.source.stopped = true;
        await assert.rejects(c.policy.revalidate(scope, permission, request));
      }),
    );
    c.h.source.stopped = false;
    assert.deepEqual(await row(c), before);
    c.results.push(
      operation +
        ': stopped after authorization/work denies current policy/final COMMIT and rolls back real SQL',
    );
    await c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
      c.h.source.stopAtRead = c.h.source.reads + 2;
      await assert.rejects(c.policy.authorize(scope, c.proof, request));
      c.h.source.stopAtRead = Infinity;
      const permission = await c.policy.authorize(scope, c.proof, request);
      c.h.source.stopAtRead = c.h.source.reads + 2;
      await assert.rejects(c.policy.revalidate(scope, permission, request));
      c.h.source.stopAtRead = Infinity;
    });
    c.results.push(
      operation +
        ': source stops during awaited owning reads deny authorization and repeated fence',
    );
  }
}
async function actualStateFences(base: PolicyContext): Promise<void> {
  const changes: readonly (readonly [string, SQL])[] = [
    ['disabled', sql`enabled=false`],
    ['archived', sql`archived=true,enabled=false`],
    ['disconnected', sql`native_connected=false`],
    ['generation', sql`account_generation=account_generation+1`],
    ['config', sql`config_version=config_version+1`],
    ['resource', sql`resource_revision=resource_revision+1`],
  ];
  for (const [name, change] of changes) {
    const c = await freshPolicyContext(base);
    const before = await row(c);
    await assert.rejects(
      c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
        const request = policyRequest(c);
        const permission = await c.policy.authorize(scope, c.proof, request);
        await serviceDatabase(c, scope).execute(
          sql`UPDATE connections.accounts SET ${change} WHERE id=${c.scenario.record.accountId}`,
        );
        await assert.rejects(c.policy.revalidate(scope, permission, request));
      }),
    );
    assert.deepEqual(await row(c), before);
    c.results.push(
      'actual current account ' + name + ' denies Access final policy and rolls back SQL',
    );
  }
}
async function workspaceFences(base: PolicyContext): Promise<void> {
  for (const [name, change] of [
    ['revision', sql`lifecycle_revision=lifecycle_revision+1`],
    ['suspension', sql`state='suspended',lifecycle_revision=lifecycle_revision+1`],
  ] as const) {
    const c = await freshPolicyContext(base);
    const before = (
      await c.h.gateway.auth.database.admin.query(
        'SELECT state,lifecycle_revision FROM workspaces.workspaces WHERE id=$1',
        [c.scenario.actor.tenantId],
      )
    ).rows;
    await assert.rejects(
      c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
        const request = policyRequest(c, 'ack');
        const permission = await c.policy.authorize(scope, c.proof, request);
        await serviceDatabase(c, scope).execute(
          sql`UPDATE workspaces.workspaces SET ${change} WHERE id=${c.scenario.actor.tenantId}`,
        );
        await assert.rejects(c.policy.revalidate(scope, permission, request));
      }),
    );
    assert.deepEqual(
      (
        await c.h.gateway.auth.database.admin.query(
          'SELECT state,lifecycle_revision FROM workspaces.workspaces WHERE id=$1',
          [c.scenario.actor.tenantId],
        )
      ).rows,
      before,
    );
    c.results.push(
      'actual workspace lifecycle/suspension denies ACK policy and rolls back: ' + name,
    );
  }
}
async function staleSource(base: PolicyContext): Promise<void> {
  for (const [field, value] of Object.entries({
    runtimeEpoch: 'restarted',
    expiresAt: '2000-01-01T00:00:00Z',
  })) {
    const c = await freshPolicyContext(base);
    const request = policyRequest(c, 'ack');
    await assert.rejects(
      c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
        const permission = await c.policy.authorize(scope, c.proof, request);
        const change = {};
        Reflect.set(change, field, value);
        c.h.source.change(c.ref, change);
        await assert.rejects(c.policy.revalidate(scope, permission, request));
      }),
    );
    c.results.push('source ' + field + ' changes after authorization deny ACK fence');
  }
  const c = await freshPolicyContext(base);
  const request = policyRequest(c, 'committed_readback');
  const oldOrigin = request.target.origin;
  for (const [field, value] of Object.entries({
    nativeIdentityFingerprint: 'changed',
    nativeAccountId: 'rebound',
    accountGeneration: 99,
    configVersion: 99,
    resourceRevision: 99,
    effectiveCutoff: '2090-01-01T00:00:00Z',
  })) {
    await assert.rejects(
      c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
        const permission = await c.policy.authorize(scope, c.proof, request);
        const origin = { ...oldOrigin };
        Reflect.set(origin, field, value);
        c.h.source.change(c.ref, { origin });
        await assert.rejects(c.policy.revalidate(scope, permission, request));
      }),
    );
    c.h.source.change(c.ref, { origin: oldOrigin });
    c.results.push('current source ' + field + ' mutation denies fresh committed readback policy');
  }
}
async function revokedSource(base: PolicyContext): Promise<void> {
  const revoked = await freshPolicyContext(base);
  await assert.rejects(
    revoked.h.gateway.runner.run(serviceRequest(revoked), async (scope) => {
      const input = policyRequest(revoked, 'ack');
      const permission = await revoked.policy.authorize(scope, revoked.proof, input);
      const proof = revoked.proof;
      assert(revoked.h.facade.owns(proof));
      revoked.h.source.privateIssuer().revoke(proof);
      await assert.rejects(revoked.policy.revalidate(scope, permission, input));
    }),
  );
  base.results.push('owner revokes proof after authorize: Access ACK and COMMIT both deny');
}
async function freshReadback(base: PolicyContext): Promise<void> {
  const c = await freshPolicyContext(base);
  const ingest = policyRequest(c);
  let old: unknown;
  await c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
    old = await c.policy.authorize(scope, c.proof, ingest);
    await serviceDatabase(c, scope).execute(
      sql`UPDATE connections.accounts SET name='committed policy marker' WHERE id=${c.scenario.record.accountId}`,
    );
    await c.policy.revalidate(scope, old, ingest);
  });
  await c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
    await assert.rejects(c.policy.revalidate(scope, old, ingest));
    for (const operation of ['committed_readback', 'ack'] as const) {
      const input = policyRequest(c, operation);
      const permission = await c.policy.authorize(scope, c.proof, input);
      assert.equal(
        (
          await serviceDatabase(c, scope).execute(
            sql`SELECT name FROM connections.accounts WHERE id=${c.scenario.record.accountId}`,
          )
        ).rows[0]?.['name'],
        'committed policy marker',
      );
      await c.policy.revalidate(scope, permission, input);
    }
  });
  c.results.push(
    'definite real SQL COMMIT then fresh readback/ACK Access scopes; closed ingest permission never substitutes',
  );
}
async function expiry(base: PolicyContext): Promise<void> {
  const c = await freshPolicyContext(base);
  c.h.source.change(c.ref, { expiresAt: new Date(Date.now() + 1200).toISOString() });
  const proof = await c.h.source.privateIssuer().renew(c.ref);
  const expiring = { ...c, proof };
  const request = policyRequest(expiring, 'ack');
  const before = await row(c);
  await assert.rejects(
    c.h.gateway.runner.run(serviceRequest(expiring), async (scope) => {
      const permission = await c.policy.authorize(scope, proof, request);
      await serviceDatabase(expiring, scope).execute(
        sql`UPDATE connections.accounts SET name='expired rollback' WHERE id=${c.scenario.record.accountId}`,
      );
      const remaining = Date.parse(request.target.expiresAt) - Date.now() + 25;
      if (remaining > 0)
        await new Promise<void>((resolve) => {
          setTimeout(resolve, remaining);
        });
      await assert.rejects(c.policy.revalidate(scope, permission, request));
    }),
  );
  assert.deepEqual(await row(c), before);
  c.results.push(
    'immutable proof expires during work: Access ACK and COMMIT deny, actual SQL rolled back',
  );
}
export async function policyLifecycleCases(c: PolicyContext): Promise<void> {
  await sourceFences(c);
  await actualStateFences(c);
  await workspaceFences(c);
  await revokedSource(c);
  await staleSource(c);
  await freshReadback(c);
  await expiry(c);
}
