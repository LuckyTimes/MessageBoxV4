export interface AccessActor {
  readonly tenantId: string;
  readonly userId: string;
  readonly role: string;
  readonly isTenantActive: boolean;
  readonly isUserEnabled: boolean;
  readonly isMembershipEnabled: boolean;
  readonly groupIds: readonly string[];
  readonly sendPolicy:
    | { readonly mode: 'inherit' }
    | { readonly mode: 'selected'; readonly accountIds: readonly string[] };
}
export interface SubjectAccessFacts {
  readonly tenantId: string;
  readonly subjectId: string;
  readonly kind: 'conversation' | 'contact';
  readonly currentGroupId: string | null;
  readonly conversationAccountGroupIds: readonly string[];
}
export interface HistoricalAccessFacts {
  readonly tenantId: string;
  readonly subjectId: string;
  readonly responsibility: { readonly sessionId: string; readonly groupId: string | null } | null;
  readonly historyGroupId: string | null;
}
export interface SendAccountFacts {
  readonly tenantId: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly subjectId: string;
  readonly groupIds: readonly string[];
}
export interface TransferReplyFacts {
  readonly tenantId: string;
  readonly subjectId: string;
  readonly accountId: string;
  readonly conversationId: string;
}
export interface GroupAccessFacts {
  readonly tenantId: string;
  readonly groupId: string;
}
export interface ResponsibilityAccessFacts {
  readonly tenantId: string;
  readonly subjectId: string;
  readonly ownerId: string;
  readonly isActive: boolean;
}
function isActiveTenantActor(actor: AccessActor): boolean {
  const isKnownRole =
    actor.role === 'tenant_admin' || actor.role === 'supervisor' || actor.role === 'manager';
  return isKnownRole && actor.isTenantActive && actor.isUserEnabled && actor.isMembershipEnabled;
}
function hasGroup(actor: AccessActor, groupId: string | null): boolean {
  return groupId !== null && actor.groupIds.includes(groupId);
}
// Owner-supplied facts are policy inputs, never authentication or fence proofs.
export function canAccessSubject(actor: AccessActor, subject: SubjectAccessFacts): boolean {
  if (!isActiveTenantActor(actor) || actor.tenantId !== subject.tenantId) return false;
  if (actor.role === 'tenant_admin') return true;
  if (subject.currentGroupId !== null) return hasGroup(actor, subject.currentGroupId);
  return subject.conversationAccountGroupIds.some((groupId) => hasGroup(actor, groupId));
}
export function canReadHistoricalFact(
  actor: AccessActor,
  subject: SubjectAccessFacts,
  history: HistoricalAccessFacts,
): boolean {
  if (!canAccessSubject(actor, subject)) return false;
  if (history.tenantId !== subject.tenantId || history.subjectId !== subject.subjectId)
    return false;
  if (actor.role === 'tenant_admin') return true;
  if (history.responsibility !== null) return hasGroup(actor, history.responsibility.groupId);
  return (
    hasGroup(actor, history.historyGroupId) ||
    (history.historyGroupId === null && subject.currentGroupId === null)
  );
}
export function canUseBaseSendAccount(
  actor: AccessActor,
  account: Pick<SendAccountFacts, 'tenantId' | 'accountId' | 'groupIds'>,
): boolean {
  if (!isActiveTenantActor(actor) || actor.tenantId !== account.tenantId) return false;
  return (
    actor.role === 'tenant_admin' || account.groupIds.some((groupId) => hasGroup(actor, groupId))
  );
}
export function permitsSelectedAccount(actor: AccessActor, accountId: string): boolean {
  switch (actor.sendPolicy.mode) {
    case 'inherit':
      return true;
    case 'selected':
      return actor.sendPolicy.accountIds.includes(accountId);
  }
}
function matchesReplyAccount(account: SendAccountFacts, reply: TransferReplyFacts | null): boolean {
  return (
    reply !== null &&
    reply.tenantId === account.tenantId &&
    reply.subjectId === account.subjectId &&
    reply.accountId === account.accountId &&
    reply.conversationId === account.conversationId
  );
}
// Q only: responsibility, capabilities, transfer acknowledgement and CAS are separate gates.
export function canUseSendAccount(
  actor: AccessActor,
  subject: SubjectAccessFacts,
  account: SendAccountFacts,
  reply: TransferReplyFacts | null,
): boolean {
  if (!canAccessSubject(actor, subject)) return false;
  if (account.tenantId !== subject.tenantId || account.subjectId !== subject.subjectId)
    return false;
  const hasBaseOrReply =
    canUseBaseSendAccount(actor, account) || matchesReplyAccount(account, reply);
  return hasBaseOrReply && permitsSelectedAccount(actor, account.accountId);
}
export function canClaimGroup(
  actor: AccessActor,
  subject: SubjectAccessFacts,
  group: GroupAccessFacts,
): boolean {
  if (!canAccessSubject(actor, subject) || group.tenantId !== subject.tenantId) return false;
  if (subject.currentGroupId !== null) return subject.currentGroupId === group.groupId;
  if (!subject.conversationAccountGroupIds.includes(group.groupId)) return false;
  return actor.role === 'tenant_admin' || hasGroup(actor, group.groupId);
}
export function canTransferToGroup(
  actor: AccessActor,
  subject: SubjectAccessFacts,
  group: GroupAccessFacts,
): boolean {
  return canAccessSubject(actor, subject) && group.tenantId === subject.tenantId;
}
export function canBindSubjects(
  actor: AccessActor,
  source: SubjectAccessFacts,
  target: SubjectAccessFacts,
): boolean {
  if (!canAccessSubject(actor, source) || !canAccessSubject(actor, target)) return false;
  if (source.subjectId === target.subjectId || target.kind !== 'contact') return false;
  if (actor.role === 'tenant_admin') return true;
  return source.kind === 'conversation' && source.currentGroupId === target.currentGroupId;
}
// Role/ownership only; the owner still enforces lifecycle, versions and action-specific facts.
export function hasResponsibilityPermission(
  actor: AccessActor,
  subject: SubjectAccessFacts,
  action: string,
  responsibility: ResponsibilityAccessFacts | null,
): boolean {
  if (!canAccessSubject(actor, subject)) return false;
  switch (action) {
    case 'claim':
    case 'takeover':
    case 'resume_archived':
      return true;
    case 'close':
    case 'readmark':
    case 'upload':
    case 'send':
      return hasActiveResponsibility(actor, subject, responsibility);
    default:
      return false;
  }
}
export function canAdministerSubject(actor: AccessActor, subject: SubjectAccessFacts): boolean {
  return actor.role === 'tenant_admin' && canAccessSubject(actor, subject);
}

function hasActiveResponsibility(
  actor: AccessActor,
  subject: SubjectAccessFacts,
  responsibility: ResponsibilityAccessFacts | null,
): boolean {
  return (
    responsibility !== null &&
    responsibility.isActive &&
    responsibility.tenantId === subject.tenantId &&
    responsibility.subjectId === subject.subjectId &&
    responsibility.ownerId === actor.userId
  );
}
