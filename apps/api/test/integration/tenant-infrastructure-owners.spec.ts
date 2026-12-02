import { afterAll, beforeAll, expect, it } from 'vitest';
import type { InfrastructureIssuer } from '#modules/access';
import {
  openProviderAccountResourceFixture,
  type ProviderAccountResourceFixture,
} from '../fixtures/provider-account-resource.js';
import type { AccessScenario } from '../fixtures/access.js';
import { FixtureInfrastructureOwner } from '../fixtures/tenant-infrastructure-owner.js';
import {
  compositionPins,
  recordCompositionClosure,
} from '../fixtures/tenant-infrastructure-owners-observations.js';

let fixture: ProviderAccountResourceFixture;
let storage: FixtureInfrastructureOwner;
let job: FixtureInfrastructureOwner;
let a: AccessScenario;
let b: AccessScenario;
let accountA: string;
let accountB: string;
let before: Readonly<Record<string, string>> = {};
beforeAll(async () => {
  before = await compositionPins();
  fixture = await openProviderAccountResourceFixture();
  storage = new FixtureInfrastructureOwner(fixture.accounts, 'storage', 'write');
  job = new FixtureInfrastructureOwner(fixture.accounts, 'job', 'enqueue');
  fixture.infrastructure.registerProducer(storage);
  fixture.infrastructure.registerProducer(job);
});
beforeAll(async () => {
  a = await fixture.seed();
  accountA = (await fixture.accounts.create(a)).id;
});
beforeAll(async () => {
  b = await fixture.seed();
  accountB = (await fixture.accounts.create(b)).id;
});
afterAll(async () => {
  let cleanup: Readonly<{ accounts: number; intents: number }> | null = null;
  try {
    if (typeof fixture !== 'undefined') cleanup = await fixture.close();
  } finally {
    await recordCompositionClosure(before, {
      cleanup,
      tenantIds: typeof fixture === 'undefined' ? [] : fixture.knownTenants(),
      cleanupRows: typeof fixture === 'undefined' ? [] : fixture.cleanupRows,
      childCleanup: [],
      processes: null,
    });
  }
  expect(cleanup).toEqual({ accounts: 0, intents: 0 });
});
it('MO01 real Connections and distinct storage write and job enqueue owners coexist', async () => {
  await fixture.accounts.run(a, accountA, async (scope, admission) => {
    const lease = await fixture.producer.open(scope, admission, accountA);
    const read = await fixture.infrastructure.resolve(
      scope,
      lease.context,
      lease.proof,
      lease.owner.facts,
    );
    const write = await fixture.infrastructure.resolve(
      scope,
      lease.context,
      await storage.grant(scope, admission, accountA),
      storage.request(),
    );
    const enqueue = await fixture.infrastructure.resolve(
      scope,
      lease.context,
      await job.grant(scope, admission, accountA),
      job.request(),
    );
    const identities = await Promise.all(
      [read, write, enqueue].map((handle) => fixture.infrastructure.revalidate(scope, handle)),
    );
    expect(identities.map((value) => value.kind)).toEqual(['connector-state', 'storage', 'job']);
    expect(identities.map((value) => value.use)).toEqual(['read', 'write', 'enqueue']);
    expect(new Set(identities.map((value) => value.key)).size).toBe(3);
    expect(
      identities.every((value) => value.accountId === accountA && value.tenantId === a.tenantId),
    ).toBe(true);
  });
});
it('MO02 same reference supersession is restricted to its issuing owner', async () => {
  await fixture.accounts.run(a, accountA, async (scope, admission) => {
    const lease = await fixture.producer.open(scope, admission, accountA);
    const read = await fixture.infrastructure.resolve(
      scope,
      lease.context,
      lease.proof,
      lease.owner.facts,
    );
    const old = await fixture.infrastructure.resolve(
      scope,
      lease.context,
      await storage.grant(scope, admission, accountA),
      storage.request(),
    );
    const enqueue = await fixture.infrastructure.resolve(
      scope,
      lease.context,
      await job.grant(scope, admission, accountA),
      job.request(),
    );
    const fresh = await fixture.infrastructure.resolve(
      scope,
      lease.context,
      await storage.issue(scope),
      storage.request(),
    );
    await expect(fixture.infrastructure.revalidate(scope, old)).rejects.toMatchObject({
      code: 'RESOURCE_UNAVAILABLE',
    });
    expect((await fixture.infrastructure.revalidate(scope, read)).use).toBe('read');
    expect((await fixture.infrastructure.revalidate(scope, enqueue)).use).toBe('enqueue');
    expect((await fixture.infrastructure.revalidate(scope, fresh)).use).toBe('write');
  });
});
it('MO03 adding a write owner never promotes a Connections read proof', async () => {
  await fixture.accounts.run(a, accountA, async (scope, admission) => {
    const lease = await fixture.producer.open(scope, admission, accountA);
    await expect(
      fixture.infrastructure.resolve(scope, lease.context, lease.proof, storage.request()),
    ).rejects.toThrow();
    await expect(
      fixture.infrastructure.resolve(scope, lease.context, lease.proof, {
        ...lease.owner.facts,
        use: 'write',
      }),
    ).rejects.toThrow();
    const proof = await storage.grant(scope, admission, accountA);
    await expect(
      fixture.infrastructure.resolve(scope, lease.context, proof, job.request()),
    ).rejects.toThrow();
    await expect(
      fixture.infrastructure.resolve(scope, lease.context, proof, {
        ...storage.request(),
        localId: 'foreign-object',
      }),
    ).rejects.toThrow();
  });
});
it('MO04 unavailable owner cannot fall back to another registered producer', async () => {
  await fixture.accounts.run(a, accountA, async (scope, admission) => {
    const lease = await fixture.producer.open(scope, admission, accountA);
    const read = await fixture.infrastructure.resolve(
      scope,
      lease.context,
      lease.proof,
      lease.owner.facts,
    );
    const proof = await storage.grant(scope, admission, accountA);
    const write = await fixture.infrastructure.resolve(
      scope,
      lease.context,
      proof,
      storage.request(),
    );
    const calls = job.calls;
    storage.available = false;
    try {
      await expect(fixture.infrastructure.revalidate(scope, write)).rejects.toThrow(
        'FIXTURE_RESOURCE_DENIED',
      );
      expect((await fixture.infrastructure.revalidate(scope, read)).kind).toBe('connector-state');
      expect(job.calls).toBe(calls);
    } finally {
      storage.available = true;
    }
  });
});
it('MO05 owner proofs reject copies closed scopes and another tenant', async () => {
  const saved = await fixture.accounts.run(a, accountA, async (scope, admission) => {
    const lease = await fixture.producer.open(scope, admission, accountA);
    const proof = await storage.grant(scope, admission, accountA);
    await expect(
      fixture.infrastructure.resolve(scope, lease.context, { ...proof }, storage.request()),
    ).rejects.toThrow();
    const handle = await fixture.infrastructure.resolve(
      scope,
      lease.context,
      proof,
      storage.request(),
    );
    return { scope, handle, proof };
  });
  await expect(fixture.infrastructure.revalidate(saved.scope, saved.handle)).rejects.toThrow();
  await fixture.accounts.run(b, accountB, async (scope, admission) => {
    const lease = await fixture.producer.open(scope, admission, accountB);
    await expect(
      fixture.infrastructure.resolve(scope, lease.context, saved.proof, storage.request()),
    ).rejects.toThrow();
    const own = await fixture.infrastructure.resolve(
      scope,
      lease.context,
      await storage.grant(scope, admission, accountB),
      storage.request(),
    );
    expect((await fixture.infrastructure.revalidate(scope, own)).tenantId).toBe(b.tenantId);
  });
});
it('MO06 failed registration leaks no usable issuer and duplicate registration is denied', async () => {
  let captured: InfrastructureIssuer | undefined;
  const broken = {
    bindIssuer(issuer: InfrastructureIssuer): void {
      captured = issuer;
      throw new Error('FIXTURE_BIND_FAILURE');
    },
    requireCurrent(): Promise<never> {
      throw new Error('Unexpected broken producer callback');
    },
  };
  expect(() => {
    fixture.infrastructure.registerProducer(broken);
  }).toThrow('FIXTURE_BIND_FAILURE');
  expect(() => {
    fixture.infrastructure.registerProducer(storage);
  }).toThrow();
  expect(() => {
    fixture.infrastructure.registerProducer(fixture.producer);
  }).toThrow();
  await fixture.accounts.run(a, accountA, async (scope, admission) => {
    const lease = await fixture.producer.open(scope, admission, accountA);
    const issuer = captured;
    if (!issuer) throw new Error('Missing captured issuer');
    expect(() => issuer.issue(scope, accountA, lease.owner.facts)).toThrow();
    expect(
      (
        await fixture.capabilities.revalidate(
          scope,
          await fixture.capabilities.open(scope, admission, accountA),
        )
      ).accountId,
    ).toBe(accountA);
  });
});
