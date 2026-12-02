import { Injectable } from '@nestjs/common';
import {
  AccessFacade,
  AccessReadFacade,
  HistoryReadAuthorityFacade,
  IntegrationScopeFacade,
} from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  HistoryReadCheckpoint,
  HistoryResourceUnavailableError,
  type HistoryReadCheckpointFacts,
} from './history.js';
import type { HistorySubjectSnapshot } from './history-repository.js';

interface AdmissionEntry {
  readonly scope: TransactionScope;
  readonly context: unknown;
  readonly plan: object;
  readonly mode: 'local' | 'integration';
}
interface AuthorizationEntry {
  readonly scope: TransactionScope;
  readonly admission: object;
  readonly subject: HistorySubjectSnapshot;
  readonly permission: object;
  readonly integrationPermission: object | null;
}
@Injectable()
export class HistoryOperation extends HistoryReadCheckpoint {
  private readonly admissions = new WeakMap<object, AdmissionEntry>();
  private readonly authorizations = new WeakMap<object, AuthorizationEntry>();
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly resources: HistoryReadAuthorityFacade,
    private readonly integrations: IntegrationScopeFacade,
  ) {
    super();
  }

  async admitLocal(scope: TransactionScope, proof: unknown): Promise<object> {
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    return this.admit(scope, context, 'local');
  }
  admitInScope(scope: TransactionScope, context: unknown): Promise<object> {
    return this.admit(scope, context, 'integration');
  }
  private async admit(
    scope: TransactionScope,
    context: unknown,
    mode: AdmissionEntry['mode'],
  ): Promise<object> {
    const plan = await this.reads.create(scope, context);
    await this.reads.revalidate(scope, plan);
    const admission = Object.freeze({});
    this.admissions.set(admission, Object.freeze({ scope, context, plan, mode }));
    return admission;
  }
  private admission(scope: TransactionScope, proof: object): AdmissionEntry {
    const entry = this.admissions.get(proof);
    if (entry?.scope !== scope) throw new HistoryResourceUnavailableError();
    return entry;
  }
  async plan(scope: TransactionScope, admission: object): Promise<object> {
    const entry = this.admission(scope, admission);
    await this.reads.revalidate(scope, entry.plan);
    this.admission(scope, admission);
    return entry.plan;
  }

  async authorizeLocal(
    scope: TransactionScope,
    admission: object,
    subject: HistorySubjectSnapshot,
  ): Promise<object> {
    const entry = this.admission(scope, admission);
    if (entry.mode !== 'local') throw new HistoryResourceUnavailableError();
    const permission = await this.resources.authorize(scope, entry.plan, subject.resource);
    const authorization = this.seal(scope, {
      admission,
      subject,
      permission,
      integrationPermission: null,
    });
    await this.revalidate(scope, authorization);
    return authorization;
  }

  async authorizeInScope(
    scope: TransactionScope,
    admission: object,
    subject: HistorySubjectSnapshot,
    integrationProof: unknown,
  ): Promise<object> {
    const entry = this.admission(scope, admission);
    if (entry.mode !== 'integration') throw new HistoryResourceUnavailableError();
    const permission = await this.resources.authorize(scope, entry.plan, subject.resource);
    const checked = await this.resources.revalidate(scope, permission);
    const integrationPermission = await this.integrations.authorize(
      scope,
      integrationProof,
      {
        operation: 'history_read',
        method: 'GET',
        pathTemplate: '/api/v1/subjects/:subjectId/history',
        subjectId: checked.resource.subjectId,
        messageIds: [],
      },
      { readPlan: entry.plan, resourcePermission: permission },
    );
    const authorization = this.seal(scope, {
      admission,
      subject,
      permission,
      integrationPermission,
    });
    await this.revalidate(scope, authorization);
    return authorization;
  }
  private seal(scope: TransactionScope, input: Omit<AuthorizationEntry, 'scope'>): object {
    const authorization = Object.freeze({});
    this.authorizations.set(authorization, Object.freeze({ scope, ...input }));
    return authorization;
  }

  async revalidate(
    scope: TransactionScope,
    authorization: object,
  ): Promise<HistoryReadCheckpointFacts> {
    const entry = this.authorizations.get(authorization);
    if (entry?.scope !== scope) throw new HistoryResourceUnavailableError();
    const admission = this.admission(scope, entry.admission);
    if ((admission.mode === 'local') !== (entry.integrationPermission === null))
      throw new HistoryResourceUnavailableError();
    const projection = await this.access.currentProjection(scope, admission.context);
    const current = await this.reads.revalidate(scope, admission.plan);
    const checked = await this.resources.revalidate(scope, entry.permission);
    const integration =
      entry.integrationPermission === null
        ? null
        : await this.integrations.revalidate(scope, entry.integrationPermission);
    if (checked.resource.subjectId !== entry.subject.subjectId)
      throw new HistoryResourceUnavailableError();
    this.admission(scope, entry.admission);
    const facts = checked.resource;
    return Object.freeze({
      plan: admission.plan,
      current,
      role: projection.role,
      integration: integration?.integration ?? null,
      subject: Object.freeze({
        subjectId: facts.subjectId,
        currentGroupId: facts.currentGroupId,
        subjectVersion: facts.subjectVersion,
        assignmentVersion: facts.assignmentVersion,
        dialogGeneration: facts.dialogGeneration,
        isArchived: facts.isArchived,
        conversationAccountIds: facts.conversationAccountIds,
        resource: entry.subject.resource,
      }),
    });
  }
}
