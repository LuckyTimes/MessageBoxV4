import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Client } from 'pg';
import type { PolicyScenario } from './user-group-policy.js';
import type { AccessFixture } from './access.js';

const userState = z.strictObject({
  id: z.uuid(),
  identityVersion: z.string(),
  membershipRevision: z.string(),
  authRevision: z.string(),
  accessVersion: z.string().nullable(),
  role: z.string(),
  owner: z.boolean(),
  mode: z.enum(['inherit', 'selected']).nullable(),
  groups: z.array(z.uuid()),
  selected: z.array(z.uuid()),
});
const accountState = z.strictObject({
  accessVersion: z.string().nullable(),
  configVersion: z.string(),
  generation: z.string(),
  enabled: z.boolean(),
  archived: z.boolean(),
  connected: z.boolean().nullable(),
});
const snapshotSchema = z.strictObject({
  account: accountState,
  groupIds: z.array(z.uuid()),
  users: z.array(userState),
  accessRevision: z.string(),
  identityIntents: z.number().int(),
  accessIntents: z.number().int(),
  audits: z.number().int(),
});
export type AccountPolicyState = z.infer<typeof snapshotSchema>;
export type AccountPolicyUserState = z.infer<typeof userState>;
const snapshotSql = `SELECT jsonb_build_object(
 'account',(SELECT jsonb_build_object(
   'accessVersion',a.config_version::text,'configVersion',c.config_version::text,
   'generation',c.account_generation::text,'enabled',c.enabled,'archived',c.archived,
   'connected',c.native_connected)
   FROM connections.accounts c LEFT JOIN access.account_assignment_states a
   ON a.tenant_id=c.tenant_id AND a.account_id=c.id WHERE c.tenant_id=$1 AND c.id=$2),
 'groupIds',coalesce((SELECT jsonb_agg(group_id ORDER BY group_id) FROM access.account_groups
   WHERE tenant_id=$1 AND account_id=$2),'[]'),
 'users',(SELECT jsonb_agg(jsonb_build_object(
   'id',m.user_id,'identityVersion',m.config_version::text,'membershipRevision',m.membership_revision::text,
   'authRevision',m.auth_revision::text,'role',m.role,'owner',m.has_owner_grant,
   'accessVersion',p.config_version::text,'mode',p.mode,
   'groups',coalesce((SELECT jsonb_agg(group_id ORDER BY group_id) FROM access.user_groups
     WHERE tenant_id=$1 AND user_id=m.user_id),'[]'),
   'selected',coalesce((SELECT jsonb_agg(account_id ORDER BY account_id) FROM access.user_send_accounts
     WHERE tenant_id=$1 AND user_id=m.user_id),'[]')) ORDER BY m.user_id)
   FROM identity.memberships m LEFT JOIN access.user_send_policies p
   ON p.tenant_id=m.tenant_id AND p.user_id=m.user_id WHERE m.tenant_id=$1),
 'accessRevision',(SELECT access_revision::text FROM access.authority_revisions WHERE tenant_id=$1),
 'identityIntents',(SELECT count(*)::int FROM identity.change_intents WHERE tenant_id=$1),
 'accessIntents',(SELECT count(*)::int FROM access.change_intents WHERE tenant_id=$1),
 'audits',(SELECT count(*)::int FROM audit.events WHERE tenant_id=$1)) AS state`;

export class AccountGroupPolicyState {
  constructor(private readonly access: AccessFixture) {}
  async read(s: PolicyScenario, accountId: string): Promise<AccountPolicyState> {
    const result = await this.access.database.admin.query<{ state: unknown }>(snapshotSql, [
      s.tenantId,
      accountId,
    ]);
    return snapshotSchema.parse(result.rows[0]?.state);
  }
  user(state: AccountPolicyState, id: string): AccountPolicyUserState {
    const user = state.users.find((entry) => entry.id === id);
    if (!user) throw new Error('Expected own policy user missing');
    return user;
  }
  async groups(s: PolicyScenario, accountId: string, ids: readonly string[]): Promise<void> {
    await this.access.database.admin.query(
      'DELETE FROM access.account_groups WHERE tenant_id=$1 AND account_id=$2',
      [s.tenantId, accountId],
    );
    await this.access.database.admin.query(
      'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) SELECT gen_random_uuid(),$1,$2,unnest($3::uuid[])',
      [s.tenantId, accountId, ids],
    );
  }
  async removeAccountState(s: PolicyScenario, id: string): Promise<void> {
    await this.access.database.admin.query(
      'DELETE FROM access.user_send_accounts WHERE tenant_id=$1 AND account_id=$2',
      [s.tenantId, id],
    );
    await this.access.database.admin.query(
      'DELETE FROM access.account_groups WHERE tenant_id=$1 AND account_id=$2',
      [s.tenantId, id],
    );
    await this.access.database.admin.query(
      'DELETE FROM access.account_assignment_states WHERE tenant_id=$1 AND account_id=$2',
      [s.tenantId, id],
    );
  }
  async bulkSelectors(
    s: PolicyScenario,
    groupId: string,
    accountId: string,
  ): Promise<
    Readonly<{
      pruned: readonly string[];
      retained: string;
    }>
  > {
    const pruned = Array.from({ length: 129 }, () => randomUUID());
    const retained = randomUUID();
    const rows = [
      ...pruned.map((id) => ({ id, role: 'manager', groupId })),
      { id: retained, role: 'tenant_admin', groupId: null },
    ];
    const client = this.access.database.admin;
    try {
      await client.query('BEGIN');
      await this.insertBulk(client, s, rows, accountId);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
    return { pruned: Object.freeze(pruned), retained };
  }
  private async insertBulk(
    client: Client,
    s: PolicyScenario,
    rows: readonly Readonly<{ id: string; role: string; groupId: string | null }>[],
    accountId: string,
  ): Promise<void> {
    const values = [s.tenantId, JSON.stringify(rows), s.actorId];
    await client.query(
      "INSERT INTO identity.users(id,tenant_id,email,name,enabled) SELECT id,$1,id::text||'@example.invalid','Synthetic selector',true FROM jsonb_to_recordset($2::jsonb) AS x(id uuid)",
      values.slice(0, 2),
    );
    await client.query(
      'INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) SELECT gen_random_uuid(),$1,id,role,true,false,9007199254740993,1,1 FROM jsonb_to_recordset($2::jsonb) AS x(id uuid,role text)',
      values.slice(0, 2),
    );
    await client.query(
      'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) SELECT gen_random_uuid(),$1,x.id,c.encoded_hash,1 FROM jsonb_to_recordset($2::jsonb) AS x(id uuid),identity.password_credentials c WHERE c.tenant_id=$1 AND c.user_id=$3',
      values,
    );
    await client.query(
      "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) SELECT gen_random_uuid(),$1,id,'selected',1 FROM jsonb_to_recordset($2::jsonb) AS x(id uuid)",
      values.slice(0, 2),
    );
    await client.query(
      'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) SELECT gen_random_uuid(),$1,id,"groupId" FROM jsonb_to_recordset($2::jsonb) AS x(id uuid,"groupId" uuid) WHERE "groupId" IS NOT NULL',
      values.slice(0, 2),
    );
    await client.query(
      'INSERT INTO access.user_send_accounts(id,tenant_id,user_id,account_id) SELECT gen_random_uuid(),$1,id,$3 FROM jsonb_to_recordset($2::jsonb) AS x(id uuid)',
      [s.tenantId, JSON.stringify(rows), accountId],
    );
  }
}
