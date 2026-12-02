import { randomUUID } from 'node:crypto';
import type { UserGroupPolicyFixture, PolicyScenario } from './user-group-policy.js';
export type GroupReferenceKind =
  'user' | 'account' | 'current' | 'session' | 'message' | 'transfer';
export class GroupDeleteState {
  constructor(private readonly base: UserGroupPolicyFixture) {}
  async free(s: PolicyScenario): Promise<string> {
    const id = randomUUID();
    await this.base.access.database.admin.query(
      'INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,$3)',
      [id, s.tenantId, 'Own deletion target'],
    );
    return id;
  }
  async snapshot(s: PolicyScenario): Promise<unknown> {
    const result = await this.base.access.database.admin.query<{ state: unknown }>(
      `
 SELECT jsonb_build_object(
 'groups',(SELECT jsonb_agg(jsonb_build_array(id,name,config_version::text) ORDER BY id) FROM access.groups WHERE tenant_id=$1),
 'subjects',(SELECT jsonb_agg(jsonb_build_array(id,current_group_id,version::text) ORDER BY id) FROM messaging.subjects WHERE tenant_id=$1),
 'sessions',(SELECT jsonb_agg(jsonb_build_array(id,group_id,ended_at) ORDER BY id) FROM messaging.responsibilities WHERE tenant_id=$1),
 'messages',(SELECT jsonb_agg(jsonb_build_array(id,session_id,history_group_id) ORDER BY id) FROM messaging.messages WHERE tenant_id=$1),
 'ledger',(SELECT jsonb_agg(jsonb_build_array(client_key,operation,result->>'currentGroupId') ORDER BY client_key) FROM messaging.dialog_commands WHERE tenant_id=$1)
 ) AS state`,
      [s.tenantId],
    );
    return { policy: await this.base.state.read(s), storage: result.rows[0]?.state };
  }
  async reference(s: PolicyScenario, id: string, kind: GroupReferenceKind): Promise<void> {
    if (kind === 'user') {
      await this.base.access.database.admin.query(
        'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
        [randomUUID(), s.tenantId, s.targetId, id],
      );
      return;
    }
    if (kind === 'account') {
      await this.base.access.database.admin.query(
        'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) VALUES($1,$2,$3,$4)',
        [randomUUID(), s.tenantId, this.base.account(s), id],
      );
      return;
    }
    await this.base.state.initialHistory(s);
    const query = {
      current: 'UPDATE messaging.subjects SET current_group_id=$2 WHERE tenant_id=$1',
      session:
        "UPDATE messaging.responsibilities SET group_id=$2,ended_at=now(),close_reason='release' WHERE tenant_id=$1",
      message: 'UPDATE messaging.messages SET history_group_id=$2 WHERE tenant_id=$1',
      transfer:
        "INSERT INTO messaging.dialog_commands(tenant_id,actor_user_id,client_key,operation,request_hash,subject_id,result_id,result) SELECT $1,$3,'own-transfer-reference','transfer',repeat('a',64),id,id,jsonb_build_object('kind','session','subjectId',id,'sessionId',null,'ownerUserId',null,'subjectVersion',0,'assignmentVersion',0,'dialogGeneration',0,'currentGroupId',$2::text) FROM messaging.subjects WHERE tenant_id=$1",
    }[kind];
    await this.base.access.database.admin.query(
      query,
      kind === 'transfer' ? [s.tenantId, id, s.actorId] : [s.tenantId, id],
    );
  }
  async cleanup(): Promise<unknown> {
    const tenants = this.base.state.tenants;
    for (const table of ['messaging.dialog_commands', 'messaging.contacts']) {
      await this.base.access.database.admin.query(
        'DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [tenants],
      );
    }
    const result = await this.base.access.database.admin.query<{ remaining: string }>(
      'SELECT ((SELECT count(*) FROM messaging.dialog_commands WHERE tenant_id=ANY($1::uuid[]))+(SELECT count(*) FROM messaging.contacts WHERE tenant_id=ANY($1::uuid[])))::text AS remaining',
      [tenants],
    );
    if (result.rows[0]?.remaining !== '0')
      throw new Error('Own deletion extra fixture data remains');
    return { ownTenantIds: tenants, remaining: 0 };
  }
}
