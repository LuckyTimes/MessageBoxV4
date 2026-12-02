import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { InboundSourceSnapshot } from '#modules/connections';
import { serviceRequest, type ServiceContext } from './native-account-service-cases.js';

export async function serviceLifecycleCases(c: ServiceContext): Promise<void> {
  const { h, ref, proof, results } = c;
  const origin = h.facade.resolve(proof).origin;
  const valid: InboundSourceSnapshot = {
    purpose: 'native_account_inbound',
    origin,
    runtimeEpoch: 'controlled-epoch:1',
    expiresAt: '2099-01-01T00:00:00Z',
  };
  for (const change of [
    { runtimeEpoch: 'restarted' },
    { expiresAt: '2000-01-01T00:00:00Z' },
    ...[
      { tenantId: randomUUID() },
      { accountId: randomUUID() },
      { configVersion: 2 },
      { resourceRevision: 2 },
      { accountGeneration: 2 },
      { nativeAccountId: 'foreign' },
      { effectiveCutoff: '2090-01-01T00:00:00Z' },
    ].map((value) => ({ origin: { ...origin, ...value } })),
  ]) {
    h.source.change(ref, change);
    let worked = false;
    await assert.rejects(
      h.gateway.runner.run(serviceRequest(c), () => {
        worked = true;
        return Promise.resolve();
      }),
    );
    assert.equal(worked, false);
    h.source.change(ref, valid);
    results.push('stale source before work: ' + JSON.stringify(change));
  }
  const wrongPurpose = { ...valid };
  Reflect.set(wrongPurpose, 'purpose', 'provider_receipt');
  h.source.change(ref, wrongPurpose);
  await assert.rejects(h.source.privateIssuer().renew(ref));
  h.source.change(ref, valid);
  results.push('wrong-purpose bootstrap denied');
  h.source.stopAtRead = h.source.reads + 2;
  await assert.rejects(h.gateway.runner.run(serviceRequest(c), () => Promise.resolve()));
  h.source.stopAtRead = Infinity;
  results.push('native mutation during awaited owning reads denied');
  await accountCases(c);
  await workspaceCases(c);
  await expiryCases(c, valid);
}
async function accountCases(c: ServiceContext): Promise<void> {
  const { h, results } = c;
  for (const [name, mutation] of [
    ['disabled', 'enabled=false'],
    ['archived', 'archived=true,enabled=false'],
    ['native disconnected', 'native_connected=false'],
    ['generation', 'account_generation=account_generation+1'],
    ['config', 'config_version=config_version+1'],
    ['resource', 'resource_revision=resource_revision+1'],
    ['native', "native_binding=jsonb_set(native_binding, '{nativeAccountId}', '\"changed\"')"],
    ['cutoff', "accept_messages_after=accept_messages_after+interval '1 microsecond'"],
  ]) {
    assert(name && mutation);
    const scenario = await h.gateway.seed();
    const reference = h.source.reference(await h.origin(scenario));
    const token = await h.source.privateIssuer().renew(reference);
    const run = { ...c, scenario, ref: reference, proof: token };
    await h.gateway.auth.database.admin.query(
      'UPDATE connections.accounts SET ' + mutation + ' WHERE id=$1',
      [scenario.record.accountId],
    );
    await assert.rejects(h.gateway.runner.run(serviceRequest(run), () => Promise.resolve()));
    await assert.rejects(h.source.privateIssuer().renew(reference));
    results.push('actual account ' + name + ' denies admission and renewal');
  }
}
async function workspaceCases(c: ServiceContext): Promise<void> {
  const { h, results } = c;
  for (const mutation of [
    'lifecycle_revision=lifecycle_revision+1',
    "state='suspended',lifecycle_revision=lifecycle_revision+1",
  ]) {
    const scenario = await h.gateway.seed();
    const reference = h.source.reference(await h.origin(scenario));
    const token = await h.source.privateIssuer().renew(reference);
    const run = { ...c, scenario, ref: reference, proof: token };
    await h.gateway.auth.database.admin.query(
      'UPDATE workspaces.workspaces SET ' + mutation + ' WHERE id=$1',
      [scenario.actor.tenantId],
    );
    await assert.rejects(h.gateway.runner.run(serviceRequest(run), () => Promise.resolve()));
    results.push('workspace lifecycle fences service proof: ' + mutation);
  }
}
async function expiryCases(c: ServiceContext, valid: InboundSourceSnapshot): Promise<void> {
  const { h, ref, results } = c;
  const expiring = h.source.reference(valid.origin);
  h.source.change(expiring, { expiresAt: new Date(Date.now() + 700).toISOString() });
  const token = await h.source.privateIssuer().renew(expiring);
  h.source.change(expiring, { expiresAt: valid.expiresAt });
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 750);
  });
  assert.throws(() => c.bridge.resolve(token));
  results.push('native renewal cannot extend immutable proof expiry');
  const revoked = await h.source.privateIssuer().renew(ref);
  h.source.privateIssuer().revoke(revoked);
  await assert.rejects(h.gateway.runner.run(serviceRequest(c, revoked), () => Promise.resolve()));
  results.push('owning revoke denies subsequent transaction');
}
