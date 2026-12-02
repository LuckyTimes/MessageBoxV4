import { DrizzleGroupCatalogRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-groups.repository.js';
import { PostgresPendingSessionAttachment } from '../../src/modules/messaging/infrastructure/persistence/pending-session-attachment.adapter.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CurrentSessionResourceAuthority } from '../../src/modules/access/infrastructure/current-session-resource-authority.js';
import { DrizzleDialogSessionsRepository } from '../../src/modules/messaging/infrastructure/persistence/drizzle-dialog-sessions.repository.js';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';

let fixture: AccessFixture;
let authority: CurrentSessionResourceAuthority;
let repository: DrizzleDialogSessionsRepository;
const tenants: string[] = [];
interface ResourceScenario {
  readonly auth: AccessScenario;
  readonly subjectId: string;
  readonly sessionId: string;
  readonly groupId: string;
  readonly unrelatedGroupId: string;
}
interface BoundResource {
  readonly scope: TransactionScope;
  readonly context: object;
  readonly proof: object;
}
beforeAll(async () => {
  fixture = await openAccessFixture();
  authority = new CurrentSessionResourceAuthority(
    fixture.services.runner,
    fixture.services.read,
    new DrizzleGroupCatalogRepository(fixture.services.runner, fixture.services.database),
  );
  repository = new DrizzleDialogSessionsRepository(
    fixture.services.runner,
    fixture.services.database,
    authority,
    new PostgresPendingSessionAttachment(fixture.services.runner, fixture.services.database),
  );
});
afterAll(async () => {
  await fixture.database.admin.query(
    'DELETE FROM messaging.responsibilities WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.database.admin.query(
    'DELETE FROM messaging.conversations WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.database.admin.query(
    'DELETE FROM messaging.subjects WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.close();
});
async function seed(
  options: {
    hidden?: boolean;
    hiddenHistory?: boolean;
    unassigned?: boolean;
    owner?: 'self' | 'other' | 'none';
  } = {},
): Promise<ResourceScenario> {
  const auth = await fixture.seed({ role: 'manager', actorOwner: false });
  tenants.push(auth.tenantId);
  const ids = {
    auth,
    subjectId: randomUUID(),
    sessionId: randomUUID(),
    groupId: randomUUID(),
    unrelatedGroupId: randomUUID(),
  };
  await seedGroups(ids, options.hidden === true);
  await fixture.database.admin.query(
    "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id) VALUES($1,$2,'contact','Synthetic resource',$3)",
    [ids.subjectId, auth.tenantId, options.unassigned ? null : ids.groupId],
  );
  const accountId = randomUUID();
  await fixture.database.admin.query(
    "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity) VALUES($1,$2,$3,$4,'synthetic','{}')",
    [randomUUID(), auth.tenantId, ids.subjectId, accountId],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.account_assignment_states(id,tenant_id,account_id,config_version) VALUES($1,$2,$3,1)',
    [randomUUID(), auth.tenantId, accountId],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), auth.tenantId, accountId, ids.groupId],
  );
  if (options.owner !== 'none') {
    await fixture.database.admin.query(
      'INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id) VALUES($1,$2,$3,$4,$5)',
      [
        ids.sessionId,
        auth.tenantId,
        ids.subjectId,
        options.owner === 'other' ? auth.targetId : auth.actorId,
        options.hiddenHistory ? ids.unrelatedGroupId : ids.groupId,
      ],
    );
  }
  return ids;
}
async function seedGroups(ids: ResourceScenario, hidden: boolean): Promise<void> {
  await fixture.database.admin.query(
    "INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,'Assigned'),($3,$2,'Unrelated')",
    [ids.groupId, ids.auth.tenantId, ids.unrelatedGroupId],
  );
  if (!hidden)
    await fixture.database.admin.query(
      'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
      [randomUUID(), ids.auth.tenantId, ids.auth.actorId, ids.groupId],
    );
}
async function withResource<T>(
  record: ResourceScenario,
  work: (bound: BoundResource) => Promise<T>,
): Promise<T> {
  const proof = await fixture.services.authentication.verifyCookie(record.auth.cookie);
  return fixture.services.runner.run(
    {
      admission: proof,
      operationId: randomUUID(),
      locks: [
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId: record.auth.tenantId,
          resourceId: record.auth.tenantId,
          mode: 'shared',
        },
        {
          rank: 30,
          namespace: 'messaging-subject',
          tenantId: record.auth.tenantId,
          resourceId: record.subjectId,
          mode: 'exclusive',
        },
      ],
    },
    async (scope) => {
      const context = await fixture.services.facade.resolveCurrentContext(scope, {
        kind: 'local_cookie',
        proof,
      });
      const resource = await repository.load(scope, record.subjectId);
      if (!resource) throw new Error('Missing synthetic owning resource');
      return work({ scope, context, proof: resource.proof });
    },
  );
}
it('authorizes actual owning session close and mark-read from genuine current SQL and local context', async () => {
  const record = await seed();
  await withResource(record, async ({ scope, context, proof }) => {
    const close = await authority.authorize(scope, context, proof, {
      action: 'close',
      expectedSessionId: record.sessionId,
    });
    expect((await authority.revalidate(scope, close)).actorUserId).toBe(record.auth.actorId);
    const mark = await authority.authorize(scope, context, proof, {
      action: 'mark_read',
      expectedSessionId: record.sessionId,
      expectedGeneration: 0,
      expectedAssignmentVersion: 0,
    });
    expect((await authority.revalidate(scope, mark)).action).toBe('mark_read');
  });
});
it('hides a currently inaccessible subject before reporting ownership conflicts', async () => {
  const record = await seed({ hidden: true, owner: 'other' });
  await withResource(record, async ({ scope, context, proof }) => {
    await expect(
      authority.authorize(scope, context, proof, { action: 'close' }),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE', kind: 'not_found' });
  });
});
it('hides inaccessible active-session history before mark-read ownership and version errors', async () => {
  const record = await seed({ hiddenHistory: true, owner: 'other' });
  await withResource(record, async ({ scope, context, proof }) => {
    await expect(
      authority.authorize(scope, context, proof, {
        action: 'mark_read',
        expectedSessionId: randomUUID(),
        expectedGeneration: 999,
        expectedAssignmentVersion: 999,
      }),
    ).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
  });
});
it('uses only actual attached conversation groups for unassigned contact claim and preserves validation errors', async () => {
  const record = await seed({ unassigned: true, owner: 'none' });
  await withResource(record, async ({ scope, context, proof }) => {
    await expect(
      authority.authorize(scope, context, proof, { action: 'start' }),
    ).rejects.toMatchObject({ code: 'CLAIM_GROUP_REQUIRED', kind: 'validation' });
    await expect(
      authority.authorize(scope, context, proof, {
        action: 'start',
        claimGroupId: record.unrelatedGroupId,
      }),
    ).rejects.toMatchObject({ code: 'CLAIM_GROUP_REQUIRED' });
    const grant = await authority.authorize(scope, context, proof, {
      action: 'start',
      claimGroupId: record.groupId,
    });
    expect((await authority.revalidate(scope, grant)).allowedClaimGroupIds).toEqual([
      record.groupId,
    ]);
  });
});
it('preserves an own-active start no-op without requiring a new claim group', async () => {
  const record = await seed({ unassigned: true });
  await withResource(record, async ({ scope, context, proof }) => {
    const grant = await authority.authorize(scope, context, proof, {
      action: 'start',
      claimGroupId: record.unrelatedGroupId,
    });
    expect((await authority.revalidate(scope, grant)).resource.activeSession?.id).toBe(
      record.sessionId,
    );
  });
});
it('reports a visible foreign owner as conflict without minting a close permission', async () => {
  const record = await seed({ owner: 'other' });
  await withResource(record, async ({ scope, context, proof }) => {
    await expect(
      authority.authorize(scope, context, proof, { action: 'close' }),
    ).rejects.toMatchObject({ code: 'OWNERSHIP_CHANGED', kind: 'conflict' });
  });
});
it.each([
  [1, 0, 'GENERATION_CONFLICT'],
  [0, 1, 'ASSIGNMENT_CONFLICT'],
] as const)('rejects mark-read current fences %i/%i', async (generation, assignment, code) => {
  const record = await seed();
  await withResource(record, async ({ scope, context, proof }) => {
    await expect(
      authority.authorize(scope, context, proof, {
        action: 'mark_read',
        expectedSessionId: record.sessionId,
        expectedGeneration: generation,
        expectedAssignmentVersion: assignment,
      }),
    ).rejects.toMatchObject({ code, kind: 'conflict' });
  });
});
it('does not promote replay permission to mutation after the active session is gone', async () => {
  const record = await seed({ owner: 'none' });
  await withResource(record, async ({ scope, context, proof }) => {
    const replay = await authority.authorizeReplay(scope, context, proof, {
      expectedGeneration: 0,
    });
    expect((await authority.revalidateReplay(scope, replay)).purpose).toBe('session_replay');
    await expect(authority.revalidate(scope, replay)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    const mutation = await authority.authorize(scope, context, proof, { action: 'start' });
    await expect(authority.revalidateReplay(scope, mutation)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
  });
});
it('rejects reconstructed copied closed and superseded resource proofs', async () => {
  const record = await seed();
  const captured = await withResource(record, async ({ scope, context, proof }) => {
    await expect(
      authority.authorize(scope, context, { ...proof }, { action: 'close' }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    await expect(
      authority.authorize({ ...scope }, context, proof, { action: 'close' }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    const grant = await authority.authorize(scope, context, proof, { action: 'close' });
    await repository.load(scope, record.subjectId);
    await expect(authority.revalidate(scope, grant)).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    return { scope, grant };
  });
  await expect(authority.revalidate(captured.scope, captured.grant)).rejects.toThrow();
});
