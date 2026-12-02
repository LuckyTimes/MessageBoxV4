import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { InboundServiceProof, ProviderInboundSourceRegistration } from '#modules/connections';
import { TenantAdmissionRegistry } from '#platform/database/tenant-admission';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { InboundOrigin } from '#modules/connections';
import type { GatewayScenario } from './provider-outbound-gateway.fixture.js';
import { SourceHarness } from './provider-inbound-source.fixture.js';
import { openGatewayFixture } from './provider-outbound-gateway.fixture.js';

class ForgedProof extends InboundServiceProof {
  protected readonly inboundServiceHandle = true as const;
}

interface CaseResult {
  readonly name: string;
  readonly passed: boolean;
}
type CaseContext = Readonly<{
  h: SourceHarness;
  scenario: GatewayScenario;
  origin: InboundOrigin;
  ref: object;
  proof: InboundServiceProof;
  check: (name: string, work: () => Promise<void> | void) => Promise<void>;
}>;
async function group0(context: CaseContext): Promise<void> {
  const gateway = context.h.gateway;
  const { h, scenario, origin, ref, proof, check } = context;
  await check(
    'S01 genuine composed private native/account source principal revalidates in real PG scope',
    async () => {
      const principal = await h.current(scenario, proof);
      assert.equal(principal.kind, 'native_account_service');
      assert.equal(principal.purpose, 'native_account_inbound');
      assert.equal(principal.workspaceRevision, 1);
      assert.notEqual(principal.principalId, scenario.actor.actorId);
      assert.equal(Object.isFrozen(principal.origin), true);
      assert.deepEqual(gateway.app.get(TenantAdmissionRegistry).resolve(proof), {
        tenantId: principal.origin.tenantId,
        actorId: principal.principalId,
      });
    },
  );
  await check('S02 forged/copied/serialized proof and human cookie cannot resolve', async () => {
    for (const value of [
      new ForgedProof(),
      Object.assign({}, proof),
      JSON.parse(JSON.stringify(proof)),
      scenario.actor.cookie,
    ]) {
      assert.equal(h.facade.owns(value), false);
      assert.throws(() => h.facade.resolve(value));
      await assert.rejects(h.current(scenario, value));
    }
  });
  await check('S03 invented/copied/foreign native reference cannot issue', async () => {
    await assert.rejects(h.issue(scenario, {}));
    await assert.rejects(h.issue(scenario, { ...ref }));
    await assert.rejects(h.issue(scenario, h.other.reference(origin)));
  });
  await check('S04 wrong purpose from registered source is rejected', async () => {
    const bad = h.source.reference(origin);
    const candidate = { purpose: 'native_account_inbound' as const };
    Reflect.set(candidate, 'purpose', 'outgoing');
    h.source.change(bad, candidate);
    await assert.rejects(h.issue(scenario, bad));
  });
}
async function group1(context: CaseContext): Promise<void> {
  const { h, scenario, ref, proof, check } = context;
  const gateway = context.h.gateway;
  await check('S05 missing T20 and closed genuine scope reject issue/revalidation', async () => {
    const request = await gateway.request(scenario);
    await gateway.runner.run(
      { ...request, locks: request.locks.filter((lock) => lock.rank === 10) },
      async (scope) => {
        await assert.rejects(h.source.privateIssuer().issue(scope, ref));
        await assert.rejects(h.facade.revalidate(scope, proof));
      },
    );
    let closed: TransactionScope | undefined;
    await gateway.runner.run(request, (scope) => {
      closed = scope;
      return Promise.resolve();
    });
    if (!closed) throw new Error('No closed scope');
    await assert.rejects(h.facade.revalidate(closed, proof));
  });
  await check('S06 tenant and account crossover reject genuine handles', async () => {
    const foreign = await gateway.seed();
    await assert.rejects(h.current(foreign, proof));
    await assert.rejects(h.issue(foreign, ref));
    const request = await gateway.request(scenario);
    await gateway.runner.run(
      {
        ...request,
        locks: request.locks.map((lock) =>
          lock.rank === 20 ? { ...lock, resourceId: randomUUID() } : lock,
        ),
      },
      async (scope) => {
        await assert.rejects(h.facade.revalidate(scope, proof));
      },
    );
  });
}
async function group2(context: CaseContext): Promise<void> {
  const { h, scenario, ref, proof, check } = context;
  await check('S07 wrong owner cannot revoke; owning revoke kills handle', async () => {
    assert.throws(() => {
      h.other.privateIssuer().revoke(proof);
    });
    const token = await h.issue(scenario, ref);
    h.source.privateIssuer().revoke(token);
    assert.throws(() => h.facade.resolve(token));
    await assert.rejects(h.current(scenario, token));
  });
  await check('S08 native stop and runtime epoch changes fence future use', async () => {
    h.source.stopped = true;
    await assert.rejects(h.current(scenario, proof));
    h.source.stopped = false;
    h.source.change(ref, { runtimeEpoch: 'controlled-epoch:2' });
    await assert.rejects(h.current(scenario, proof));
    h.source.change(ref, { runtimeEpoch: 'controlled-epoch:1' });
  });
  await check('S09 expired native registration cannot issue/revalidate', async () => {
    h.source.change(ref, { expiresAt: '2000-01-01T00:00:00Z' });
    await assert.rejects(h.issue(scenario, ref));
    await assert.rejects(h.current(scenario, proof));
    h.source.change(ref, { expiresAt: '2099-01-01T00:00:00Z' });
  });
  await check('S10 native stop during awaited owning reads is fenced again', async () => {
    h.source.stopAtRead = h.source.reads + 2;
    await assert.rejects(h.current(scenario, proof));
    h.source.stopAtRead = Infinity;
  });
}
async function group3(context: CaseContext): Promise<void> {
  const { h, scenario, origin, check } = context;
  const gateway = context.h.gateway;
  await check(
    'S11 registered source origin cannot spoof native identity/account/cutoff',
    async () => {
      for (const change of [
        { accountId: randomUUID() },
        { nativeAccountId: 'foreign-native' },
        { nativeIdentityFingerprint: 'f'.repeat(64) },
        { effectiveCutoff: '2090-01-01T00:00:00Z' },
        { tenantId: randomUUID() },
        { accountGeneration: 2 },
        { configVersion: 2 },
        { resourceRevision: 2 },
      ]) {
        const candidate = h.source.reference({ ...origin, ...change });
        await assert.rejects(h.issue(scenario, candidate));
      }
    },
  );
  await check('S12 registration seals on first use and forbids replacement', () => {
    assert.throws(() => {
      gateway.app.get(ProviderInboundSourceRegistration).register('late-source', h.other);
    });
  });
}
async function group4(context: CaseContext): Promise<void> {
  const { h, check } = context;
  const gateway = context.h.gateway;
  for (const [name, sql] of [
    ['S13 account disabled', 'enabled=false'],
    ['S14 account archived', 'archived=true,enabled=false'],
    ['S15 account disconnected', 'native_connected=false'],
    ['S16 account generation', 'account_generation=account_generation+1'],
    ['S17 account config', 'config_version=config_version+1'],
    ['S18 account resource revision', 'resource_revision=resource_revision+1'],
    [
      'S19 native binding',
      "native_binding=jsonb_set(native_binding, '{nativeAccountId}', '\"changed-native\"')",
    ],
    ['S20 cutoff', "accept_messages_after=accept_messages_after+interval '1 microsecond'"],
  ]) {
    if (!name || !sql) throw new Error('Missing controlled mutation');
    await check(name + ' fences previously issued proof', async () => {
      const current = await gateway.seed();
      const reference = h.source.reference(await h.origin(current));
      const token = await h.issue(current, reference);
      await gateway.auth.database.admin.query(
        'UPDATE connections.accounts SET ' + sql + ' WHERE tenant_id=$1 AND id=$2',
        [current.actor.tenantId, current.record.accountId],
      );
      await assert.rejects(h.current(current, token));
    });
  }
}
async function group5(context: CaseContext): Promise<void> {
  const { h, check } = context;
  const gateway = context.h.gateway;
  await check(
    'S21 current workspace lifecycle revision fences prior proof even while active',
    async () => {
      const current = await gateway.seed();
      const reference = h.source.reference(await h.origin(current));
      const token = await h.issue(current, reference);
      await gateway.auth.database.admin.query(
        'UPDATE workspaces.workspaces SET lifecycle_revision=lifecycle_revision+1 WHERE id=$1',
        [current.actor.tenantId],
      );
      await assert.rejects(h.current(current, token));
    },
  );
  await check(
    'S22 current workspace suspension denies proof inside an already genuine scope',
    async () => {
      const current = await gateway.seed();
      const reference = h.source.reference(await h.origin(current));
      const token = await h.issue(current, reference);
      await gateway.runner.run(await gateway.request(current), async (scope) => {
        await gateway.auth.database.admin.query(
          "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
          [current.actor.tenantId],
        );
        try {
          await assert.rejects(h.facade.revalidate(scope, token));
        } finally {
          await gateway.auth.database.admin.query(
            "UPDATE workspaces.workspaces SET state='active' WHERE id=$1",
            [current.actor.tenantId],
          );
        }
      });
    },
  );
}

async function expiry(context: CaseContext): Promise<void> {
  const { h, scenario, origin, check } = context;
  await check('S23 immutable proof expiry cannot be extended by native renewal', async () => {
    const reference = h.source.reference(origin);
    const expiresAt = new Date(Date.now() + 750).toISOString();
    h.source.change(reference, { expiresAt });
    const token = await h.issue(scenario, reference);
    h.source.change(reference, { expiresAt: '2099-01-01T00:00:00Z' });
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 800);
    });
    assert.throws(() => h.facade.resolve(token));
    await assert.rejects(h.current(scenario, token));
  });
}

export async function runSourceCases(): Promise<{ qualification: string; results: CaseResult[] }> {
  const gateway = await openGatewayFixture();
  const results: CaseResult[] = [];
  const check = async (name: string, work: () => Promise<void> | void): Promise<void> => {
    await work();
    results.push({ name, passed: true });
  };
  try {
    const h = new SourceHarness(gateway);
    const scenario = await gateway.seed();
    const origin = await h.origin(scenario);
    const ref = h.source.reference(origin);
    const proof = await h.issue(scenario, ref);
    const context = { h, scenario, origin, ref, proof, check };
    await group0(context);
    await group1(context);
    await group2(context);
    await group3(context);
    await group4(context);
    await group5(context);
    await expiry(context);
    return {
      qualification:
        'Retained044 owning-source tests via human test drivers;020 service admission tested separately;048 SQL pipeline NOT installed',
      results,
    };
  } finally {
    await gateway.close();
  }
}
