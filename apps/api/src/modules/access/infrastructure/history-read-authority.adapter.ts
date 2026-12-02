import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessDeniedError } from '../application/access-policy.js';
import { AccessReadFacade, type CheckedAccessReadPlan } from '../application/access-read-plan.js';
import {
  HistoryReadAuthorityFacade,
  HistoryReadResourceUnavailableError,
  type HistoryReadResourceRegistration,
  type HistoryReadResourceProducer,
  type HistoryReadResourceFacts,
  type CheckedHistoryReadPermission,
} from '../application/history-read-authority.js';

const counter = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const factsSchema = z.strictObject({
  tenantId: z.uuid(),
  actorUserId: z.uuid(),
  subjectId: z.uuid(),
  currentGroupId: z.uuid().nullable(),
  subjectVersion: counter,
  assignmentVersion: counter,
  dialogGeneration: counter,
  isArchived: z.boolean(),
  conversationAccountIds: z.array(z.uuid()),
});
interface ResourceEntry {
  readonly scope: TransactionScope;
  readonly facts: HistoryReadResourceFacts;
}
interface PermissionEntry {
  readonly scope: TransactionScope;
  readonly plan: unknown;
  readonly resource: object;
}
function objectProof(value: unknown): object {
  if (typeof value !== 'object' || value === null) throw new AccessDeniedError();
  return value;
}
function requireReadAccess(facts: HistoryReadResourceFacts, plan: CheckedAccessReadPlan): void {
  if (facts.tenantId !== plan.tenantId || facts.actorUserId !== plan.actorUserId)
    throw new AccessDeniedError();
  if (plan.isTenantAdmin) return;
  const allowed =
    facts.currentGroupId === null
      ? facts.conversationAccountIds.some((id) => plan.permittedAccountIds.includes(id))
      : plan.userGroupIds.includes(facts.currentGroupId);
  if (!allowed) throw new HistoryReadResourceUnavailableError();
}

@Injectable()
export class CurrentHistoryReadAuthority
  extends HistoryReadAuthorityFacade
  implements HistoryReadResourceRegistration
{
  private producer: HistoryReadResourceProducer | undefined;
  private readonly resources = new WeakMap<object, ResourceEntry>();
  private readonly latest = new WeakMap<TransactionScope, Map<string, object>>();
  private readonly permissions = new WeakMap<object, PermissionEntry>();
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly reads: AccessReadFacade,
  ) {
    super();
  }

  registerProducer(producer: HistoryReadResourceProducer): void {
    if (this.producer) throw new AccessDeniedError();
    this.producer = producer;
    producer.bindIssuer(
      Object.freeze({
        issue: (scope: TransactionScope, facts: HistoryReadResourceFacts): object =>
          this.issue(scope, facts),
      }),
    );
  }

  private issue(scope: TransactionScope, input: HistoryReadResourceFacts): object {
    const parsed = factsSchema.safeParse(input);
    if (!parsed.success || parsed.data.tenantId !== scope.tenantId) throw new AccessDeniedError();
    const facts = Object.freeze({
      ...parsed.data,
      conversationAccountIds: Object.freeze([...parsed.data.conversationAccountIds]),
    });
    this.assertScope(scope, facts.subjectId);
    const proof = Object.freeze({});
    this.resources.set(proof, Object.freeze({ scope, facts }));
    let current = this.latest.get(scope);
    if (!current) {
      current = new Map();
      this.latest.set(scope, current);
    }
    current.set(facts.subjectId, proof);
    return proof;
  }

  async authorize(scope: TransactionScope, plan: unknown, resource: unknown): Promise<object> {
    const entry = Object.freeze({ scope, plan, resource: objectProof(resource) });
    await this.check(entry);
    const permission = Object.freeze({});
    this.permissions.set(permission, entry);
    return permission;
  }

  async revalidate(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedHistoryReadPermission> {
    const entry = this.permissions.get(objectProof(permission));
    if (entry?.scope !== scope) throw new AccessDeniedError();
    return this.check(entry);
  }

  private resource(scope: TransactionScope, proof: object): HistoryReadResourceFacts {
    const entry = this.resources.get(proof);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    this.assertScope(scope, entry.facts.subjectId);
    if (this.latest.get(scope)?.get(entry.facts.subjectId) !== proof) throw new AccessDeniedError();
    return entry.facts;
  }

  private async check(entry: PermissionEntry): Promise<CheckedHistoryReadPermission> {
    this.resource(entry.scope, entry.resource);
    const plan = await this.reads.revalidate(entry.scope, entry.plan);
    const facts = this.resource(entry.scope, entry.resource);
    requireReadAccess(facts, plan);
    return Object.freeze({
      purpose: 'history_read',
      actorUserId: plan.actorUserId,
      resource: facts,
    });
  }

  private assertScope(scope: TransactionScope, subjectId: string): void {
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode: 'shared',
    });
  }
}
