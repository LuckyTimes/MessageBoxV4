import { randomUUID, randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { AccessFixture, AccessScenario } from './access.js';
import { hashLocalCsrf } from '../../src/modules/identity/infrastructure/local-auth-csrf.js';

export type PolicySeedOptions = Readonly<{
  actorRole?: 'tenant_admin' | 'manager' | 'supervisor';
  actorOwner?: boolean;
  targetOwner?: boolean;
  targetRole?: 'tenant_admin' | 'manager';
  accounts?: number;
}>;
export type PolicySeed = AccessScenario &
  Readonly<{
    groupIds: readonly string[];
    accountIds: readonly string[];
  }>;
export const policyStateSchema = z.object({
  identityVersion: z.string(),
  membershipRevision: z.string(),
  credentialRevision: z.string(),
  authRevision: z.string(),
  accessVersion: z.string(),
  accessRevision: z.string(),
  mode: z.enum(['inherit', 'selected']),
  groups: z.array(z.uuid()),
  selected: z.array(z.uuid()),
  identityIntents: z.number().int(),
  accessIntents: z.number().int(),
  audits: z.number().int(),
});
export type PolicyState = z.infer<typeof policyStateSchema>;

/** Admin SQL establishes labelled initial synthetic state and observes owning rows only. */
export class UserPolicyState {
  readonly tenants: string[] = [];
  constructor(readonly access: AccessFixture) {}

  async seed(s: AccessScenario, options: PolicySeedOptions): Promise<PolicySeed> {
    this.tenants.push(s.tenantId);
    const groupIds = [randomUUID(), randomUUID()];
    const accountIds = Array.from({ length: options.accounts ?? 2 }, () => randomUUID());
    const targetRole = options.targetRole ?? (options.targetOwner ? 'tenant_admin' : 'manager');
    await this.access.database.admin.query(
      'UPDATE identity.memberships SET role=$3 WHERE tenant_id=$1 AND user_id=$2',
      [s.tenantId, s.actorId, options.actorRole ?? 'tenant_admin'],
    );
    await this.access.database.admin.query(
      'UPDATE identity.memberships SET role=$3,config_version=9007199254740993 WHERE tenant_id=$1 AND user_id=$2',
      [s.tenantId, s.targetId, targetRole],
    );
    await this.access.database.admin.query(
      "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'inherit',11)",
      [randomUUID(), s.tenantId, s.targetId],
    );
    await this.access.database.admin.query(
      "UPDATE access.user_send_policies SET mode='inherit',config_version=7 WHERE tenant_id=$1 AND user_id=$2",
      [s.tenantId, s.actorId],
    );
    await this.seedGroups(s, groupIds);
    await this.seedAccounts(s, groupIds, accountIds);
    return { ...s, groupIds: Object.freeze(groupIds), accountIds: Object.freeze(accountIds) };
  }
  private async seedGroups(s: AccessScenario, ids: readonly string[]): Promise<void> {
    await this.access.database.admin.query(
      "INSERT INTO access.groups(id,tenant_id,name,config_version) VALUES($1,$2,'Initial one',1),($3,$2,'Initial two',1)",
      [ids[0], s.tenantId, ids[1]],
    );
    await this.access.database.admin.query(
      'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4),($5,$2,$6,$4)',
      [randomUUID(), s.tenantId, s.actorId, ids[0], randomUUID(), s.targetId],
    );
  }
  private async seedAccounts(
    s: AccessScenario,
    groups: readonly string[],
    ids: readonly string[],
  ): Promise<void> {
    const rows = ids.map((id, index) => ({
      id,
      state: randomUUID(),
      assignment: randomUUID(),
      groupId: ids.length > 2 || index === 0 ? groups[0] : groups[1],
    }));
    const data = JSON.stringify(rows);
    await this.access.database.admin.query(
      "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation) SELECT id,$1,'telegram','Initial synthetic',true,false,0,0 FROM jsonb_to_recordset($2::jsonb) AS x(id uuid)",
      [s.tenantId, data],
    );
    await this.access.database.admin.query(
      'INSERT INTO access.account_assignment_states(id,tenant_id,account_id,config_version) SELECT state,$1,id,1 FROM jsonb_to_recordset($2::jsonb) AS x(id uuid,state uuid)',
      [s.tenantId, data],
    );
    await this.access.database.admin.query(
      'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) SELECT assignment,$1,id,"groupId" FROM jsonb_to_recordset($2::jsonb) AS x(id uuid,assignment uuid,"groupId" uuid)',
      [s.tenantId, data],
    );
  }
  async read(s: AccessScenario): Promise<PolicyState> {
    const result = await this.access.database.admin.query(
      `SELECT m.config_version::text AS "identityVersion",
       m.membership_revision::text AS "membershipRevision",
       c.credential_revision::text AS "credentialRevision",m.auth_revision::text AS "authRevision",
       p.config_version::text AS "accessVersion",r.access_revision::text AS "accessRevision",p.mode,
       coalesce((SELECT jsonb_agg(group_id ORDER BY group_id) FROM access.user_groups WHERE tenant_id=$1 AND user_id=$2),'[]') AS groups,
       coalesce((SELECT jsonb_agg(account_id ORDER BY account_id) FROM access.user_send_accounts WHERE tenant_id=$1 AND user_id=$2),'[]') AS selected,
       (SELECT count(*)::int FROM identity.change_intents WHERE tenant_id=$1) AS "identityIntents",
       (SELECT count(*)::int FROM access.change_intents WHERE tenant_id=$1) AS "accessIntents",
       (SELECT count(*)::int FROM audit.events WHERE tenant_id=$1 AND action='admin.change') AS audits
       FROM identity.memberships m JOIN identity.password_credentials c USING(tenant_id,user_id)
       JOIN access.user_send_policies p USING(tenant_id,user_id)
       JOIN access.authority_revisions r USING(tenant_id) WHERE m.tenant_id=$1 AND m.user_id=$2`,
      [s.tenantId, s.targetId],
    );
    if (result.rows.length !== 1) throw new Error('Exact synthetic target state is missing');
    return policyStateSchema.parse(result.rows[0]);
  }
  async initialHistory(s: PolicySeed): Promise<unknown> {
    const subject = randomUUID();
    const conversation = randomUUID();
    const session = randomUUID();
    await this.access.database.admin.query(
      "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id) VALUES($1,$2,'contact','Initial synthetic history',$3)",
      [subject, s.tenantId, s.groupIds[1]],
    );
    await this.access.database.admin.query(
      "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,'PolicyFixturePeer','{}','direct')",
      [conversation, s.tenantId, subject, s.accountIds[0]],
    );
    await this.access.database.admin.query(
      'INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id) VALUES($1,$2,$3,$4,$5)',
      [session, s.tenantId, subject, s.targetId, s.groupIds[0]],
    );
    await this.access.database.admin.query(
      "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,session_id,history_group_id,direction,source,author) VALUES($1,$2,$3,$4,$5,$6,$7,'inbound','initial-synthetic','{}')",
      [randomUUID(), s.tenantId, subject, conversation, s.accountIds[0], session, s.groupIds[0]],
    );
    return this.history(s);
  }
  async history(s: AccessScenario): Promise<unknown> {
    const result = await this.access.database.admin.query(
      'SELECT s.current_group_id AS current,r.group_id AS session,m.history_group_id AS message FROM messaging.subjects s JOIN messaging.responsibilities r ON r.tenant_id=s.tenant_id AND r.subject_id=s.id JOIN messaging.messages m ON m.tenant_id=s.tenant_id AND m.session_id=r.id WHERE s.tenant_id=$1',
      [s.tenantId],
    );
    if (result.rows.length !== 1) throw new Error('Initial synthetic history disappeared');
    return z
      .object({ current: z.uuid(), session: z.uuid(), message: z.uuid() })
      .parse(result.rows[0]);
  }
  async withoutPolicyState(s: AccessScenario): Promise<unknown> {
    const result = await this.access.database.admin.query(
      `SELECT
       (SELECT jsonb_agg(jsonb_build_array(user_id,config_version::text,auth_revision::text,membership_revision::text) ORDER BY user_id) FROM identity.memberships WHERE tenant_id=$1) AS memberships,
       (SELECT jsonb_agg(jsonb_build_array(user_id,mode,config_version::text) ORDER BY user_id) FROM access.user_send_policies WHERE tenant_id=$1) AS policies,
       (SELECT jsonb_agg(jsonb_build_array(user_id,group_id) ORDER BY user_id,group_id) FROM access.user_groups WHERE tenant_id=$1) AS groups,
       (SELECT jsonb_agg(jsonb_build_array(user_id,account_id) ORDER BY user_id,account_id) FROM access.user_send_accounts WHERE tenant_id=$1) AS selected,
       (SELECT access_revision::text FROM access.authority_revisions WHERE tenant_id=$1) AS revision,
       (SELECT count(*)::int FROM identity.change_intents WHERE tenant_id=$1) AS identity_intents,
       (SELECT count(*)::int FROM access.change_intents WHERE tenant_id=$1) AS access_intents,
       (SELECT count(*)::int FROM audit.events WHERE tenant_id=$1) AS audits`,
      [s.tenantId],
    );
    const row: unknown = result.rows[0];
    if (row === undefined) throw new Error('Missing exact own incomplete-policy observation');
    return row;
  }
  async initialSelection(s: AccessScenario, ids: readonly string[]): Promise<void> {
    await this.access.database.admin.query(
      "UPDATE access.user_send_policies SET mode='selected' WHERE tenant_id=$1 AND user_id=$2",
      [s.tenantId, s.targetId],
    );
    await this.access.database.admin.query(
      'INSERT INTO access.user_send_accounts(id,tenant_id,user_id,account_id) SELECT gen_random_uuid(),$1,$2,unnest($3::uuid[])',
      [s.tenantId, s.targetId, ids],
    );
  }
  async accountState(s: AccessScenario, id: string, archived = false): Promise<void> {
    await this.access.database.admin.query(
      'UPDATE connections.accounts SET enabled=false,native_connected=false,archived=$3 WHERE tenant_id=$1 AND id=$2',
      [s.tenantId, id, archived],
    );
  }
  async accountSnapshot(
    s: AccessScenario,
    id: string,
  ): Promise<
    Readonly<{
      config: string;
      generation: string;
      enabled: boolean;
      archived: boolean;
      connected: boolean | null;
    }>
  > {
    const result = await this.access.database.admin.query(
      'SELECT config_version::text AS config,account_generation::text AS generation,enabled,archived,native_connected AS connected FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
      [s.tenantId, id],
    );
    return z
      .object({
        config: z.string(),
        generation: z.string(),
        enabled: z.boolean(),
        archived: z.boolean(),
        connected: z.boolean().nullable(),
      })
      .parse(result.rows[0]);
  }
  async runtimeCsrfWritable(): Promise<boolean> {
    const result = await this.access.database.admin.query(
      "SELECT has_column_privilege('mb4_runtime','identity.local_auth_sessions','csrf_hash','UPDATE') AS allowed",
    );
    return z.object({ allowed: z.boolean() }).parse(result.rows[0]).allowed;
  }
  async csrf(s: AccessScenario & Readonly<{ csrf: string }>, restore = false): Promise<void> {
    const changed = await this.access.database.admin.query(
      'UPDATE identity.local_auth_sessions SET csrf_hash=$1 WHERE id=$2 AND tenant_id=$3 AND user_id=$4',
      [restore ? hashLocalCsrf(s.csrf) : randomBytes(32), s.sessionId, s.tenantId, s.actorId],
    );
    if (changed.rowCount !== 1) throw new Error('Exact own CSRF oracle session missing');
  }
  async revoke(s: AccessScenario): Promise<void> {
    const changed = await this.access.database.admin.query(
      'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE id=$1 AND tenant_id=$2',
      [s.sessionId, s.tenantId],
    );
    if (changed.rowCount !== 1) throw new Error('Exact own revoke oracle session missing');
  }
  async cleanupBootstraps(
    hashes: readonly string[],
  ): Promise<Readonly<{ knownHashes: number; remaining: number }>> {
    if (hashes.some((value) => !/^[a-f0-9]{64}$/.test(value)))
      throw new Error('Invalid known bootstrap digest');
    const tokens = [...new Set(hashes)].map((value) => Buffer.from(value, 'hex'));
    await this.access.database.admin.query(
      'DELETE FROM identity.local_auth_bootstraps WHERE token_hash=ANY($1::bytea[])',
      [tokens],
    );
    const result = await this.access.database.admin.query(
      'SELECT count(*)::int AS remaining FROM identity.local_auth_bootstraps WHERE token_hash=ANY($1::bytea[])',
      [tokens],
    );
    const observed = z.object({ remaining: z.number().int() }).parse(result.rows[0]);
    if (observed.remaining !== 0) throw new Error('Known own bootstrap rows remain');
    return { knownHashes: tokens.length, remaining: observed.remaining };
  }
  async cleanup(): Promise<unknown> {
    for (const table of [
      'messaging.messages',
      'messaging.responsibilities',
      'messaging.conversations',
      'messaging.subjects',
      'access.user_send_accounts',
      'access.change_intents',
      'connections.stop_intents',
      'connections.accounts',
    ])
      await this.access.database.admin.query(
        'DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [this.tenants],
      );
    const result = await this.access.database.admin.query(
      'SELECT (SELECT count(*)::int FROM access.user_send_accounts WHERE tenant_id=ANY($1::uuid[])) AS selections,(SELECT count(*)::int FROM connections.accounts WHERE tenant_id=ANY($1::uuid[])) AS accounts,(SELECT count(*)::int FROM access.change_intents WHERE tenant_id=ANY($1::uuid[])) AS intents',
      [this.tenants],
    );
    return z
      .object({
        selections: z.number().int(),
        accounts: z.number().int(),
        intents: z.number().int(),
      })
      .parse(result.rows[0]);
  }
}
