import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture } from '../fixtures/access.js';
import { PlatformCompletionRegistry } from '#platform/database/platform-completion.adapter';
import { PlatformScopeRegistry } from '#platform/database/platform-control.adapter';
import { ScopeRegistry } from '#platform/database/transaction';
import {
  CurrentProvisioningAccess,
  ProvisioningAccessStateVerifier,
} from '../../src/modules/access/infrastructure/provisioning-access.adapter.js';
import {
  DrizzleGrantsStateRepository,
  CryptoAccessRecordIds,
} from '../../src/modules/access/infrastructure/persistence/drizzle-grants.repository.js';

let fixture: AccessFixture;
let access: CurrentProvisioningAccess;
beforeAll(async () => {
  fixture = await openAccessFixture();
  const completion = new PlatformCompletionRegistry(
    new PlatformScopeRegistry(),
    new ScopeRegistry(),
  );
  const { runner, database, identity } = fixture.services;
  access = new CurrentProvisioningAccess(
    completion,
    identity,
    new DrizzleGrantsStateRepository(runner, database, new CryptoAccessRecordIds()),
    new ProvisioningAccessStateVerifier(runner, database),
  );
  completion.registerAccess(access);
});
afterAll(async () => {
  await fixture.close();
});

it('rejects an actual local-cookie owner tenant transaction because it is not a provisioning apply scope', async () => {
  const scenario = await fixture.seed({ role: 'tenant_admin', actorOwner: true });
  await expect(
    fixture.run(scenario, 'exclusive', (scope) => access.initialize(scope)),
  ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  const state = await fixture.database.admin.query(
    'SELECT access_revision::int FROM access.authority_revisions WHERE tenant_id=$1',
    [scenario.tenantId],
  );
  expect(state.rows).toEqual([{ access_revision: 1 }]);
  const intents = await fixture.database.admin.query(
    'SELECT id FROM access.change_intents WHERE tenant_id=$1',
    [scenario.tenantId],
  );
  expect(intents.rows).toEqual([]);
});
it('rejects a fabricated completion receipt even for an actual enabled owner under an exclusive tenant fence', async () => {
  const scenario = await fixture.seed({ role: 'tenant_admin', actorOwner: true });
  await expect(
    fixture.run(scenario, 'exclusive', (scope) => access.revalidate(scope, Object.freeze({}))),
  ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
});
