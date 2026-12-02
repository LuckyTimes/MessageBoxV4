import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect } from 'vitest';
import {
  openLocalAuthAcceptanceFixture,
  type LocalAuthAcceptanceFixture,
} from './local-auth-acceptance.js';
import type { LocalAuthScenario } from './local-auth.js';
import { OriginalAccessProcess, scenario } from './original-session-access.js';

class State {
  readonly tenants: string[] = [];
  private local: LocalAuthAcceptanceFixture | undefined;
  private child: OriginalAccessProcess | undefined;
  get fixture(): LocalAuthAcceptanceFixture {
    if (!this.local) throw new Error('Suite not opened');
    return this.local;
  }
  get production(): OriginalAccessProcess {
    if (!this.child) throw new Error('Suite not opened');
    return this.child;
  }
  async open(): Promise<void> {
    this.local = await openLocalAuthAcceptanceFixture();
    this.child = await OriginalAccessProcess.open(this.local.terminal.seed.database.runtimeUrl);
  }
  async close(): Promise<void> {
    await this.production.close();
    for (const table of [
      'access.user_send_accounts',
      'access.user_groups',
      'access.account_groups',
      'access.account_assignment_states',
      'access.user_send_policies',
      'access.groups',
      'access.authority_revisions',
      'connections.accounts',
    ]) {
      await this.fixture.terminal.seed.database.admin.query(
        'DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [this.tenants],
      );
    }
    await this.fixture.close();
  }
}
type Role = 'manager' | 'tenant_admin' | 'supervisor';
async function seedPolicy(
  fixture: LocalAuthAcceptanceFixture,
  s: LocalAuthScenario,
  ids: { accountId: string; groupId: string },
  role: Role,
): Promise<void> {
  const { accountId, groupId } = ids;
  const db = fixture.terminal.seed.database.admin;
  await db.query(
    'UPDATE identity.memberships SET role=$3,has_owner_grant=false WHERE tenant_id=$1 AND user_id=$2',
    [s.tenantId, s.actorId, role],
  );
  await db.query(
    'INSERT INTO access.authority_revisions(id,tenant_id,access_revision) VALUES($1,$2,1)',
    [randomUUID(), s.tenantId],
  );
  await db.query(
    "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode) VALUES($1,$2,$3,'inherit')",
    [randomUUID(), s.tenantId, s.actorId],
  );
  await db.query("INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,'027 synthetic')", [
    groupId,
    s.tenantId,
  ]);
  await db.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), s.tenantId, s.actorId, groupId],
  );
  await db.query(
    "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation,native_binding,native_connected) VALUES($1::uuid,$2::uuid,'telegram','027 synthetic',true,false,1,1,jsonb_build_object('connectorId',$1::text,'companyId',$2::text,'nativeAccountId',$1::text,'credentialRef','synthetic-only','profile','synthetic-only'),true)",
    [accountId, s.tenantId],
  );
  await db.query(
    'INSERT INTO access.account_assignment_states(id,tenant_id,account_id) VALUES($1,$2,$3)',
    [randomUUID(), s.tenantId, accountId],
  );
  await db.query(
    'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), s.tenantId, accountId, groupId],
  );
}
async function setup(state: State, role: Role = 'manager') {
  const s = await state.fixture.terminal.scenario();
  state.tenants.push(s.tenantId);
  const accountId = randomUUID(),
    groupId = randomUUID(),
    subjectId = randomUUID();
  await seedPolicy(state.fixture, s, { accountId, groupId }, role);
  const resource = {
    tenantId: s.tenantId,
    subjectId,
    kind: 'contact',
    currentGroupId: groupId,
    subjectVersion: 1,
    assignmentVersion: 1,
    dialogGeneration: 1,
    isArchived: false,
    activeSession: { id: randomUUID(), ownerUserId: s.actorId, groupId },
    conversationAccountIds: [accountId],
  };
  const request = {
    accountId,
    expectedSessionId: resource.activeSession.id,
    expectedGeneration: 1,
    expectedAssignmentVersion: 1,
  };
  return {
    s: scenario(s),
    reference: await state.production.capture(s),
    resource,
    request,
    targetId: s.targetId,
  };
}
function bindState(state: State) {
  return {
    setup: (role?: Role) => setup(state, role),
    changed: async (input: Awaited<ReturnType<typeof setup>>, statement: string): Promise<void> => {
      await state.fixture.terminal.seed.database.admin.query(statement, [input.s.tenantId]);
    },
    absent: async (input: Awaited<ReturnType<typeof setup>>): Promise<void> => {
      const rows = await state.fixture.terminal.seed.database.admin.query<{ name: string }>(
        'SELECT name FROM identity.users WHERE id=$1',
        [input.targetId],
      );
      expect(rows.rows[0]?.name).not.toBe('027 staged');
    },
    get fixture() {
      return state.fixture;
    },
    get production() {
      return state.production;
    },
  };
}
export function originalAccessSuite(): ReturnType<typeof bindState> {
  const state = new State();
  beforeAll(() => state.open());
  afterAll(() => state.close());
  return bindState(state);
}
