import { randomUUID } from 'node:crypto';
import type { ReplyPolicyRequest } from '#modules/access';
import type { UserGroupPolicyFixture, PolicyScenario } from './user-group-policy.js';
export type EligibilityStatus =
  'online' | 'disabled' | 'disconnected' | 'unknown' | 'archived' | 'deleted';
export class SendEligibilityState {
  constructor(private readonly base: UserGroupPolicyFixture) {}
  async online(s: PolicyScenario): Promise<void> {
    await this.base.access.database.admin.query(
      "UPDATE connections.accounts SET native_binding=jsonb_build_object('connectorId',$2::text,'companyId',$1::text,'nativeAccountId',id::text,'credentialRef','synthetic-only-reference','profile','synthetic-policy'),native_connected=true WHERE tenant_id=$1",
      [s.tenantId, randomUUID()],
    );
  }
  async status(s: PolicyScenario, id: string, status: EligibilityStatus): Promise<void> {
    if (status === 'deleted') {
      await this.base.access.database.admin.query(
        'DELETE FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
        [s.tenantId, id],
      );
      return;
    }
    const flags = {
      online: [true, false, true],
      disabled: [false, false, true],
      disconnected: [true, false, false],
      unknown: [true, false, null],
      archived: [false, true, true],
    }[status];
    await this.base.access.database.admin.query(
      'UPDATE connections.accounts SET enabled=$3,archived=$4,native_connected=$5 WHERE tenant_id=$1 AND id=$2',
      [s.tenantId, id, ...flags],
    );
  }
  async selected(s: PolicyScenario, ids: readonly string[]): Promise<void> {
    await this.base.state.initialSelection(this.base.self(s), ids);
  }
  async snapshot(s: PolicyScenario): Promise<unknown> {
    const rows = await this.base.access.database.admin.query(
      'SELECT id,enabled,archived,native_connected,config_version::text,account_generation::text FROM connections.accounts WHERE tenant_id=$1 ORDER BY id',
      [s.tenantId],
    );
    return { policy: await this.base.state.read(this.base.self(s)), accounts: rows.rows };
  }
  async removePolicy(s: PolicyScenario): Promise<void> {
    for (const table of [
      'access.user_send_accounts',
      'access.user_groups',
      'access.user_send_policies',
    ])
      await this.base.access.database.admin.query(
        'DELETE FROM ' + table + ' WHERE tenant_id=$1 AND user_id=$2',
        [s.tenantId, s.actorId],
      );
  }
  async removeAccountState(s: PolicyScenario, id: string): Promise<void> {
    await this.base.access.database.admin.query(
      'DELETE FROM access.account_groups WHERE tenant_id=$1 AND account_id=$2',
      [s.tenantId, id],
    );
    await this.base.access.database.admin.query(
      'DELETE FROM access.account_assignment_states WHERE tenant_id=$1 AND account_id=$2',
      [s.tenantId, id],
    );
  }
  reply(s: PolicyScenario, index = 1): ReplyPolicyRequest {
    const subjectId = randomUUID(),
      conversationId = randomUUID();
    const linkedAccount = {
      tenantId: s.tenantId,
      subjectId,
      conversationId,
      accountId: this.base.account(s, index),
    };
    return {
      subjectFacts: {
        tenantId: s.tenantId,
        subjectId,
        kind: 'contact',
        currentGroupId: this.base.group(s),
        conversationAccountGroupIds: [],
      },
      linkedAccount,
      originalReplyFacts: { ...linkedAccount },
      activeResponsibility: { tenantId: s.tenantId, subjectId, ownerId: s.actorId, isActive: true },
    };
  }
}
