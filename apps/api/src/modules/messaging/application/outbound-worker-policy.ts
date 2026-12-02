import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  AccessFacade,
  OriginalSessionReconciliationFacade,
  OriginalSessionSendFacade,
} from '#modules/access';
import { LocalOriginalSessionFacade } from '#modules/identity';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { DialogSessionRepository } from './dialog-session.repository.js';
import {
  matchesCurrentDispatchTarget,
  type OutboundWorkerRecoveryRows,
  type OutboundWorkerRows,
  type OutboundWorkerSeed,
} from './outbound-worker.repository.js';

interface SendPermission {
  readonly kind: 'send';
  readonly permission: object;
  readonly authorityRevision: string;
}
export type OutboundWorkerPermission =
  SendPermission | Readonly<{ kind: 'archived_reconciliation'; permission: object }>;

@Injectable()
class OutboundWorkerOriginalSession {
  private readonly references = new WeakMap<object, string>();
  constructor(
    private readonly origins: LocalOriginalSessionFacade,
    private readonly access: AccessFacade,
  ) {}
  recover(seed: OutboundWorkerSeed): object {
    const reference: unknown = JSON.parse(seed.reference);
    const proof = this.origins.recover(reference);
    const binding = this.origins.resolve(proof);
    if (binding.tenantId !== seed.tenantId || binding.actorId !== seed.actorId)
      throw new DatabaseUnavailableError();
    this.references.set(proof, seed.reference);
    return proof;
  }
  context(scope: TransactionScope, proof: object): Promise<object> {
    return this.access.resolveCurrentContext(scope, { kind: 'original_session_background', proof });
  }
  requireReference(proof: object, reference: string): void {
    if (this.references.get(proof) !== reference) throw new DatabaseUnavailableError();
  }
}

@Injectable()
export class OutboundWorkerPolicy {
  constructor(
    private readonly originalSessions: OutboundWorkerOriginalSession,
    private readonly sends: OriginalSessionSendFacade,
    private readonly reconciliations: OriginalSessionReconciliationFacade,
    private readonly sessions: DialogSessionRepository,
  ) {}
  recover(seed: OutboundWorkerSeed): object {
    return this.originalSessions.recover(seed);
  }
  async authorize(
    scope: TransactionScope,
    proof: object,
    rows: OutboundWorkerRows,
  ): Promise<SendPermission> {
    const context = await this.originalSessions.context(scope, proof);
    const resource = await this.loadSubject(scope, rows.seed.subjectId);
    return this.authorizeSend(scope, context, rows, resource.proof);
  }
  async authorizeReconciliation(
    scope: TransactionScope,
    proof: object,
    rows: OutboundWorkerRecoveryRows,
  ): Promise<OutboundWorkerPermission> {
    const resource = await this.loadSubject(scope, rows.seed.subjectId);
    if (resource.subject.archivedAt === null) {
      const context = await this.originalSessions.context(scope, proof);
      const permission = await this.authorizeSend(scope, context, rows, resource.proof);
      if (
        rows.originalDispatch === null ||
        !matchesCurrentDispatchTarget(rows, rows.originalDispatch)
      )
        throw new DatabaseUnavailableError();
      return permission;
    }
    this.originalSessions.requireReference(proof, rows.seed.reference);
    const permission = await this.reconciliations.authorize(
      scope,
      resource.proof,
      rows.archiveAdmission?.proof,
    );
    return { kind: 'archived_reconciliation', permission };
  }
  async revalidate(scope: TransactionScope, grant: OutboundWorkerPermission): Promise<void> {
    if (grant.kind === 'archived_reconciliation')
      await this.reconciliations.revalidate(scope, grant.permission);
    else await this.sends.revalidate(scope, grant.permission);
  }
  private async loadSubject(scope: TransactionScope, subjectId: string) {
    const loaded = await this.sessions.load(scope, subjectId);
    if (!loaded) throw new DatabaseUnavailableError();
    return loaded;
  }
  private async authorizeSend(
    scope: TransactionScope,
    context: object,
    rows: OutboundWorkerRows,
    resource: object,
  ): Promise<SendPermission> {
    const permission = await this.sends.authorize(scope, context, resource, {
      accountId: rows.seed.accountId,
      expectedSessionId: rows.sessionId,
      expectedGeneration: rows.dialogGeneration,
      expectedAssignmentVersion: rows.assignmentVersion,
    });
    const current = await this.sends.revalidate(scope, permission);
    if (
      JSON.stringify([...current.resource.conversationAccountIds].sort()) !==
      JSON.stringify([...rows.seed.accountIds].sort())
    )
      throw new DatabaseUnavailableError();
    return {
      kind: 'send',
      permission,
      authorityRevision: createHash('sha256')
        .update(
          JSON.stringify({
            ...current,
            resource: {
              ...current.resource,
              conversationAccountIds: [...current.resource.conversationAccountIds].sort(),
            },
          }),
        )
        .digest('hex'),
    };
  }
}

export const outboundWorkerPolicyProviders = [OutboundWorkerOriginalSession, OutboundWorkerPolicy];
