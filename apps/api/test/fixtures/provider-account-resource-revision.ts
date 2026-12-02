import { z } from 'zod';
import { sql } from 'drizzle-orm';
import type { AccessScenario } from './access.js';
import type { ProviderAccountsFixture } from './provider-accounts.js';

const stored = z.strictObject({
  revision: z.string(),
  config: z.string(),
  generation: z.string(),
  enabled: z.boolean(),
  archived: z.boolean(),
  intents: z.number().int().nonnegative(),
});
export async function revisionOracle(
  fixture: ProviderAccountsFixture,
  scenario: AccessScenario,
  id: string,
): Promise<z.infer<typeof stored>> {
  const result = await fixture.access.database.admin.query(
    'SELECT resource_revision::text AS revision, config_version::text AS config, account_generation::text AS generation, enabled, archived, (SELECT count(*)::int FROM connections.stop_intents WHERE tenant_id=$1 AND account_id=$2) AS intents FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
    [scenario.tenantId, id],
  );
  if (result.rowCount !== 1) throw new Error('Missing own revision oracle');
  return stored.parse(result.rows[0]);
}
export async function seedRevisionMaximum(
  fixture: ProviderAccountsFixture,
  scenario: AccessScenario,
  id: string,
): Promise<void> {
  const result = await fixture.access.database.admin.query(
    'UPDATE connections.accounts SET resource_revision=9007199254740991 WHERE tenant_id=$1 AND id=$2 AND resource_revision=1 AND config_version=0 AND account_generation=0',
    [scenario.tenantId, id],
  );
  if (result.rowCount !== 1) throw new Error('Unexpected own maximum fixture');
}
export async function concurrentRevisionChanges(
  fixture: ProviderAccountsFixture,
  scenario: AccessScenario,
  id: string,
): Promise<Readonly<{ outcomes: readonly PromiseSettledResult<unknown>[]; secondPending: boolean }>> {
  const ready = Promise.withResolvers<undefined>();
  const release = Promise.withResolvers<undefined>();
  const writing = fixture.run(scenario, id, async (scope, proof) => {
    const result = await fixture.facade.change(scope, proof, id, {
      kind: 'set_enabled', enabled: false, expectedVersion: 0,
    });
    ready.resolve(undefined);
    await release.promise;
    return result;
  }, { mode: 'exclusive' });
  void writing.catch(() => { ready.resolve(undefined); });
  await ready.promise;
  const second = fixture.change(scenario, id, {
    kind: 'set_enabled', enabled: false, expectedVersion: 0,
  });
  let secondSettled = false;
  void second.then(() => { secondSettled = true; }, () => { secondSettled = true; });
  const outcomes = Promise.allSettled([writing, second]);
  let secondPending: boolean;
  try {
    await fixture.waitForExclusiveAttempt();
    secondPending = !secondSettled;
  } finally {
    release.resolve(undefined);
  }
  return { outcomes: await outcomes, secondPending };
}

export async function stagedRevisionRollback(
  fixture: ProviderAccountsFixture,
  scenario: AccessScenario,
  id: string,
): Promise<Readonly<{ stagedRevision: number; stagedIntents: number; sqlState: string }>> {
  const staged = { stagedRevision: 0, stagedIntents: 0 };
  try {
    await fixture.run(scenario, id, async (scope, proof) => {
      const changed = await fixture.facade.change(scope, proof, id, {
        kind: 'set_enabled', enabled: false, expectedVersion: 0,
      });
      staged.stagedRevision = changed.account.resourceRevision;
      staged.stagedIntents = (await fixture.facade.pendingStops(scope, proof, id)).length;
      const services = fixture.access.services;
      const binding = services.runner.assertActive(scope, {
        rank: 10, namespace: 'tenant-authority', tenantId: scenario.tenantId,
        resourceId: scenario.tenantId, mode: 'exclusive',
      });
      await services.database.resolve(scope, binding).execute(sql`SELECT 1/0`);
    }, { mode: 'exclusive' });
  } catch (error) {
    const fault = z.object({ cause: z.object({ code: z.literal('22012') }) }).parse(error);
    return { ...staged, sqlState: fault.cause.code };
  }
  throw new Error('Expected native division-by-zero fault after staging');
}
