import { expect } from 'vitest';
import { WorkspaceUnavailableError } from '../../src/modules/workspaces/domain/workspace-lifecycle.errors.js';
import { randomUUID } from 'node:crypto';
import type { LockPlan } from '#platform/database/transaction-scope';
import type { HistoryHttpFixture } from './history-http.js';
import type { PolicyScenario } from './user-group-policy.js';
import type { HistorySubject } from './history-seed.js';

const changes = {
  role: "UPDATE identity.memberships SET role='supervisor' WHERE tenant_id=$1 AND user_id=$2",
  access:
    'UPDATE access.authority_revisions SET access_revision=access_revision+1 WHERE tenant_id=$1 AND $2::uuid IS NOT NULL',
  lifecycle:
    'UPDATE workspaces.workspaces SET lifecycle_revision=lifecycle_revision+1 WHERE id=$1 AND $2::uuid IS NOT NULL',
  membership:
    'UPDATE identity.memberships SET membership_revision=membership_revision+1 WHERE tenant_id=$1 AND user_id=$2',
  credential:
    'UPDATE identity.password_credentials SET credential_revision=credential_revision+1 WHERE tenant_id=$1 AND user_id=$2',
  authentication:
    'UPDATE identity.memberships SET auth_revision=auth_revision+1 WHERE tenant_id=$1 AND user_id=$2',
  version: 'UPDATE messaging.subjects SET version=version+1 WHERE tenant_id=$1 AND id=$2',
  generation:
    'UPDATE messaging.subjects SET dialog_generation=dialog_generation+1 WHERE tenant_id=$1 AND id=$2',
  policy:
    'UPDATE access.user_send_policies SET config_version=config_version+1 WHERE tenant_id=$1 AND user_id=$2',
  assignment:
    'UPDATE messaging.subjects SET assignment_version=assignment_version+1 WHERE tenant_id=$1 AND id=$2',
  provider: "UPDATE connections.accounts SET provider='whatsapp' WHERE tenant_id=$1 AND id=$2",
  config:
    'UPDATE connections.accounts SET config_version=config_version+1 WHERE tenant_id=$1 AND id=$2',
  accountGeneration:
    'UPDATE connections.accounts SET account_generation=account_generation+1 WHERE tenant_id=$1 AND id=$2',
  cutoff:
    "UPDATE connections.accounts SET accept_messages_after=accept_messages_after+interval '1 microsecond' WHERE tenant_id=$1 AND id=$2",
  revoke: 'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1 AND id=$2',
  disableMember: 'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1 AND user_id=$2',
  disableWorkspace:
    "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=2 WHERE id=$1 AND lifecycle_revision=1 AND $2::uuid IS NOT NULL",
  transfer: 'UPDATE messaging.subjects SET current_group_id=$3 WHERE tenant_id=$1 AND id=$2',
  deny: 'UPDATE messaging.subjects SET current_group_id=$3 WHERE tenant_id=$1 AND id=$2',
} as const;
export type HistoryContextChange = keyof typeof changes;
const accountChanges: readonly HistoryContextChange[] = [
  'provider',
  'config',
  'accountGeneration',
  'cutoff',
];
const subjectChanges: readonly HistoryContextChange[] = [
  'version',
  'generation',
  'assignment',
  'deny',
  'transfer',
];

export class HistoryContextWriter {
  private readonly subjects = new Map<string, string>();
  constructor(private readonly f: HistoryHttpFixture) {}
  track(s: PolicyScenario, subject: HistorySubject): void {
    if (!this.f.tenants.includes(s.tenantId)) throw new Error('Unknown own history tenant');
    this.subjects.set(subject.id, s.tenantId);
  }
  private target(s: PolicyScenario, subject: HistorySubject, change: HistoryContextChange): string {
    if (accountChanges.includes(change)) return this.f.seedState.route(subject).accountId;
    if (subjectChanges.includes(change)) return subject.id;
    return change === 'revoke' ? s.sessionId : s.actorId;
  }
  async change(
    s: PolicyScenario,
    subject: HistorySubject,
    change: HistoryContextChange,
  ): Promise<void> {
    if (this.subjects.get(subject.id) !== s.tenantId)
      throw new Error('Unknown own history subject');
    const services = this.f.access.services;
    const authority = await this.f.otherPrincipal(s);
    const proof = await services.authentication.verifyCookie(
      authority.cookie.replace(/^mb_session=/u, ''),
    );
    const binding = services.authentication.resolve(proof);
    if (binding.tenantId !== s.tenantId || binding.actorId !== s.targetId)
      throw new Error('Own history authority mismatch');
    const accountId = this.f.seedState.route(subject).accountId;
    if (!s.accountIds.includes(accountId)) throw new Error('Unknown own history account');
    const locks = this.locks(s, subject, accountId);
    // External admin commit models revocation; it is not part of the runner transaction.
    const mutation = services.runner.run(
      { admission: proof, operationId: randomUUID(), locks },
      async (scope) => {
        for (const lock of locks) services.runner.assertActive(scope, lock);
        await services.authentication.revalidate(scope, proof);
        const values = [s.tenantId, this.target(s, subject, change)];
        if (change === 'deny' || change === 'transfer')
          values.push(this.f.seedState.group(s, change === 'deny' ? 1 : 0));
        const result = await this.f.access.database.admin.query(changes[change], values);
        if (result.rowCount !== 1) throw new Error('Exact own history context row missing');
        for (const lock of locks) services.runner.assertActive(scope, lock);
      },
    );
    if (change === 'disableWorkspace') await this.suspended(mutation, s);
    else await mutation;
  }
  private locks(s: PolicyScenario, subject: HistorySubject, accountId: string): LockPlan {
    return [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId: s.tenantId,
        resourceId: s.tenantId,
        mode: 'exclusive',
      },
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId: s.tenantId,
        resourceId: accountId,
        mode: 'exclusive',
      },
      {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: s.tenantId,
        resourceId: subject.id,
        mode: 'exclusive',
      },
    ];
  }
  private async suspended(mutation: Promise<void>, s: PolicyScenario): Promise<void> {
    await expect(mutation).rejects.toBeInstanceOf(WorkspaceUnavailableError);
    const result = await this.f.access.database.admin.query(
      "SELECT state FROM workspaces.workspaces WHERE id=$1 AND state='suspended' AND lifecycle_revision=2",
      [s.tenantId],
    );
    expect(result.rowCount).toBe(1);
  }
}
