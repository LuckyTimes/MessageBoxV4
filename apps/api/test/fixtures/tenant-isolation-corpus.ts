import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import {
  MessageBoxAccountGroupPolicyResponse,
  MessageBoxGroupResponse,
  MessageBoxProviderAccountResponse,
} from '@app/contracts';
import { HistorySeed, type HistorySubject } from './history-seed.js';
import { terminalOrigin } from './local-membership-terminal-session.js';
import {
  openSelfWorkflowFixture,
  type SelfWorkflowFixture,
} from './membership-self-mutation-fault.js';
import {
  openProvisioningHttpFixture,
  type ProvisioningHttpFixture,
} from './platform-provisioning.js';
import {
  createStaff,
  error,
  http,
  login,
  provisionTenant,
  read,
  type Actor,
  type RequestHeaders,
} from './tenant-isolation-fixture.js';
import type { PolicyScenario } from './user-group-policy.js';

export type Tenant = Awaited<ReturnType<typeof seedTenant>>;

function historySeedInput(
  manager: Actor,
  owner: Actor,
  groupIds: readonly string[],
  accountId: string,
): PolicyScenario {
  return {
    ...manager,
    actorId: manager.userId,
    targetId: owner.userId,
    cookie: '',
    csrf: '',
    groupIds,
    accountIds: [accountId],
  };
}

async function seedMembers(owner: Actor, groupId: string) {
  const staff = async (role: Parameters<typeof createStaff>[1]) => {
    const { member, input } = await createStaff(owner, role, [groupId]);
    const actor = await login(input);
    expect([actor.userId, actor.role, actor.hasOwnerGrant]).toEqual([member.id, role, false]);
    return actor;
  };
  return {
    manager: await staff('manager'),
    supervisor: await staff('supervisor'),
    tenantAdmin: await staff('tenant_admin'),
  };
}

async function seedAccount(owner: Actor, label: 'A' | 'B', groupId: string) {
  const admin = owner.headers;
  const body = { provider: 'telegram', name: label + ' offline account' };
  const account = await read(
    http('POST', 'provider-accounts', admin, body),
    201,
    MessageBoxProviderAccountResponse,
  );
  const path = 'accounts/' + account.id + '/';
  const request = http('GET', path + 'group-policy', admin);
  const policy = await read(request, 200, MessageBoxAccountGroupPolicyResponse);
  const groups = { expectedAccessConfigVersion: policy.accessConfigVersion, groupIds: [groupId] };
  await read(
    http('PUT', path + 'groups', admin, groups),
    200,
    MessageBoxAccountGroupPolicyResponse,
  );
  return account;
}

async function seedTenant(seed: HistorySeed, owner: Actor, label: 'A' | 'B') {
  const admin = owner.headers;
  const group = (name: string) =>
    read(http('POST', 'groups', admin, { name: label + ' ' + name }), 201, MessageBoxGroupResponse);
  const current = await group('current');
  const historical = await group('historical');
  const members = await seedMembers(owner, current.id);
  const account = await seedAccount(owner, label, current.id);
  const input = historySeedInput(members.manager, owner, [current.id, historical.id], account.id);
  await seed.configureAccounts(input);
  const subject = await seed.subject(input);
  const outside = await seed.subject(input, { groupId: historical.id });
  const session = await seed.session(input, subject, { endedAt: null });
  const visible = await seed.message(input, subject, {
    sessionId: session,
    externalId: '12345',
    text: label + ' visible',
  });
  const author = { kind: 'user', user_id: input.actorId, display_name: label + ' manager' };
  const hidden = await seed.message(input, subject, {
    historyGroupId: historical.id,
    text: label + ' historical',
    author,
  });
  return {
    tenantId: owner.tenantId,
    owner,
    ...members,
    current,
    historical,
    account,
    subject,
    outside,
    session,
    visible,
    hidden,
  };
}

const observedTables = [
  'identity.users',
  'identity.memberships',
  'identity.password_credentials',
  'identity.change_intents',
  'access.groups',
  'access.user_groups',
  'access.account_groups',
  'access.change_intents',
  'connections.accounts',
  'connections.stop_intents',
  'messaging.subjects',
  'messaging.contacts',
  'messaging.conversations',
  'messaging.responsibilities',
  'messaging.messages',
  'messaging.message_reads',
  'messaging.dialog_commands',
  'messaging.change_intents',
  'messaging.outgoing_outbox',
  'messaging.send_attempts',
  'media.attachments',
  'media.attachment_uploads',
  'calls.live_calls',
  'calls.control_commands',
] as const;

const membershipFrom = `FROM identity.memberships m
  JOIN identity.users u ON (u.tenant_id,u.id) = (m.tenant_id,m.user_id)
  JOIN identity.password_credentials p ON (p.tenant_id,p.user_id) = (m.tenant_id,m.user_id)`;

type StoredMembership = Readonly<{
  tenantId: string;
  userId: string;
  membershipId: string;
  role: Actor['role'];
  hasOwnerGrant: boolean;
  userEnabled: boolean;
  membershipEnabled: boolean;
  configVersion: string;
  membershipRevision: string;
  credentialRevision: string;
  authRevision: string;
}>;

export class TenantIsolationCorpus {
  private selfWorkflow: SelfWorkflowFixture | undefined;

  constructor(
    private readonly provisioning: ProvisioningHttpFixture,
    readonly tenants: Readonly<Record<'A' | 'B', Tenant>>,
    readonly platform: RequestHeaders,
  ) {}

  private state() {
    const { admin } = this.provisioning.database;
    const tenantIds = [this.tenants.A.tenantId, this.tenants.B.tenantId];
    return Promise.all(
      observedTables.map(async (table) => {
        const { rows } = await admin.query<{ count: number; digest: string }>(
          `SELECT count(*)::int AS count,
                  md5(coalesce(string_agg(to_jsonb(t)::text, chr(10) ORDER BY to_jsonb(t)::text), '')) AS digest
             FROM ${table} t WHERE tenant_id=ANY($1::uuid[])`,
          [tenantIds],
        );
        return rows[0];
      }),
    );
  }

  async unchanged(check: () => Promise<void>): Promise<void> {
    const before = await this.state();
    await check();
    expect(await this.state()).toEqual(before);
  }

  async expectForeignAndUnknownError(
    request: (id: string) => Promise<Response>,
    foreignId: string,
    status: number,
  ): Promise<void> {
    await this.unchanged(async () => {
      const foreign = await error(request(foreignId), status);
      expect(foreign).toEqual(await error(request(randomUUID()), status));
    });
  }

  async storedMembership(actor: Actor): Promise<StoredMembership> {
    const {
      rows: [member],
    } = await this.provisioning.database.admin.query<StoredMembership>(
      `SELECT m.tenant_id AS "tenantId", m.user_id AS "userId", m.id AS "membershipId",
              m.role, m.has_owner_grant AS "hasOwnerGrant", u.enabled AS "userEnabled",
              m.enabled AS "membershipEnabled", m.config_version::text AS "configVersion",
              m.membership_revision::text AS "membershipRevision",
              p.credential_revision::text AS "credentialRevision", m.auth_revision::text AS "authRevision"
         ${membershipFrom} WHERE m.tenant_id=$1 AND m.user_id=$2`,
      [actor.tenantId, actor.userId],
    );
    if (!member) throw new Error('Missing persisted synthetic membership or credential');
    return member;
  }

  async activeOwnerIds(tenantId: string): Promise<string[]> {
    const { rows } = await this.provisioning.database.admin.query<{ id: string }>(
      `SELECT m.user_id AS id ${membershipFrom}
       WHERE m.tenant_id=$1 AND m.has_owner_grant AND m.role='tenant_admin' AND m.enabled AND u.enabled
       ORDER BY m.user_id`,
      [tenantId],
    );
    return rows.map(({ id }) => id);
  }

  async selfDisableAtDomain(
    owner: Actor,
    expectedConfigVersion: string,
  ): ReturnType<SelfWorkflowFixture['useCase']['execute']> {
    this.selfWorkflow ??= await openSelfWorkflowFixture();
    const { userId, headers } = owner;
    const cookie = headers['cookie'];
    const csrfToken = headers['x-csrf-token'];
    const input = { enabled: false, expectedConfigVersion };
    return this.selfWorkflow.useCase.execute(
      { cookie, csrfToken, origin: terminalOrigin, authorization: undefined },
      { userId, input, correlationId: randomUUID() },
    );
  }

  freshSubject(tenant: Tenant, kind: 'contact' | 'conversation'): Promise<HistorySubject> {
    const { manager, owner, account, current, historical } = tenant;
    const input = historySeedInput(manager, owner, [current.id, historical.id], account.id);
    return new HistorySeed(this.provisioning.database.admin).subject(input, {
      kind,
      accountIds: kind === 'conversation' ? [account.id] : [],
    });
  }

  async refuseProvisioning(actor: RequestHeaders): Promise<void> {
    const { database, deploymentId } = this.provisioning;
    const countIntents = () =>
      database.admin.query<{ count: number }>(
        'SELECT count(*)::int AS count FROM workspaces.provisioning_intents WHERE deployment_id=$1',
        [deploymentId],
      );
    const before = await countIntents();
    const principal = await this.provisioning.seed();
    const body = {
      intentKey: randomUUID(),
      workspaceName: 'Denied tenant',
      ownerEmail: 'shared-owner@example.invalid',
      ownerName: 'Denied',
      password: 'synthetic rejected owner',
    };
    await error(this.provisioning.post(principal, body, actor), 401);
    expect((await countIntents()).rows).toEqual(before.rows);
  }

  async seedRaceOwners(): Promise<readonly [Actor, Actor]> {
    const owner = await provisionTenant(this.provisioning, await this.provisioning.seed(), 'race');
    const { member, input } = await createStaff(owner, 'tenant_admin');
    const grant = await this.provisioning.database.admin.query(
      'UPDATE identity.memberships SET has_owner_grant=true WHERE tenant_id=$1 AND user_id=$2',
      [owner.tenantId, member.id],
    );
    expect(grant.rowCount).toBe(1);
    const additional = await login(input);
    expect(additional.hasOwnerGrant).toBe(true);
    return [owner, additional];
  }

  async close(): Promise<void> {
    try {
      await this.selfWorkflow?.close();
    } finally {
      await this.provisioning.close();
    }
  }
}

export async function openCorpus(): Promise<TenantIsolationCorpus> {
  const provisioning = await openProvisioningHttpFixture();
  try {
    const principal = await provisioning.seed();
    const platform = {
      cookie: 'mb_platform_session=' + principal.credential,
      'x-csrf-token': principal.csrf,
    };
    const a = await provisionTenant(provisioning, principal, 'A');
    const b = await provisionTenant(provisioning, principal, 'B');
    expect(a.tenantId).not.toBe(b.tenantId);
    const seed = new HistorySeed(provisioning.database.admin);
    const tenants = { A: await seedTenant(seed, a, 'A'), B: await seedTenant(seed, b, 'B') };
    return new TenantIsolationCorpus(provisioning, tenants, platform);
  } catch (failure) {
    await provisioning.close();
    throw failure;
  }
}
