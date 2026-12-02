import { createHash } from 'node:crypto';
import type { CheckedAccessReadPlan } from '../application/access-read-plan.js';
import {
  SessionResourceUnavailableError,
  SessionOwnershipChangedError,
  SessionClaimGroupRequiredError,
  SessionResourceVersionError,
  type MarkReadResourceRequest,
  type MediaResourceRequest,
  type SessionResourceFacts,
  type SessionResourceRequest,
} from '../application/session-resource-authority.js';

export function canAccess(plan: CheckedAccessReadPlan, facts: SessionResourceFacts): boolean {
  if (plan.tenantId !== facts.tenantId) return false;
  if (plan.isTenantAdmin) return true;
  if (facts.currentGroupId !== null) return plan.userGroupIds.includes(facts.currentGroupId);
  return facts.conversationAccountIds.some((id) => plan.permittedAccountIds.includes(id));
}
export function claimGroups(
  plan: CheckedAccessReadPlan,
  facts: SessionResourceFacts,
): readonly string[] {
  if (facts.currentGroupId !== null) return Object.freeze([facts.currentGroupId]);
  const accounts = new Set(facts.conversationAccountIds);
  const groups = plan.accountGroups
    .filter((account) => accounts.has(account.accountId))
    .flatMap((account) => account.groupIds)
    .filter((id) => plan.isTenantAdmin || plan.userGroupIds.includes(id));
  return Object.freeze([...new Set(groups)].sort());
}
function requireClose(
  request: Readonly<{ expectedSessionId?: string }>,
  facts: SessionResourceFacts,
  actorId: string,
): void {
  const active = facts.activeSession;
  if (active?.ownerUserId !== actorId) throw new SessionOwnershipChangedError();
  if (request.expectedSessionId !== undefined && request.expectedSessionId !== active.id)
    throw new SessionOwnershipChangedError();
}
function requireOwnedVersion(
  request: Pick<
    MarkReadResourceRequest,
    'expectedSessionId' | 'expectedGeneration' | 'expectedAssignmentVersion'
  >,
  facts: SessionResourceFacts,
  plan: CheckedAccessReadPlan,
): void {
  if (
    facts.activeSession !== null &&
    !plan.isTenantAdmin &&
    !plan.userGroupIds.includes(facts.activeSession.groupId)
  )
    throw new SessionResourceUnavailableError();
  if (request.expectedSessionId !== facts.activeSession?.id)
    throw new SessionOwnershipChangedError();
  requireClose(request, facts, plan.actorUserId);
  if (request.expectedGeneration !== facts.dialogGeneration)
    throw new SessionResourceVersionError('GENERATION_CONFLICT');
  if (request.expectedAssignmentVersion !== facts.assignmentVersion)
    throw new SessionResourceVersionError('ASSIGNMENT_CONFLICT');
}
function requireConsent(
  request: Extract<SessionResourceRequest, { action: 'channel_consent' }>,
  facts: SessionResourceFacts,
  plan: CheckedAccessReadPlan,
): void {
  requireClose(request, facts, plan.actorUserId);
  if (request.expectedGeneration !== facts.dialogGeneration)
    throw new SessionResourceVersionError('GENERATION_CONFLICT');
  if (request.expectedAssignmentVersion !== facts.assignmentVersion)
    throw new SessionResourceVersionError('ASSIGNMENT_CONFLICT');
}
function requireMedia(
  request: MediaResourceRequest,
  facts: SessionResourceFacts,
  plan: CheckedAccessReadPlan,
): void {
  if (facts.isArchived) throw new SessionResourceUnavailableError();
  // Upload/attach are own-session operations, independent of send selection/readiness.
  requireOwnedVersion(request, facts, plan);
}
export function requireAction(
  request: Exclude<SessionResourceRequest, { action: 'bind' }>,
  facts: SessionResourceFacts,
  plan: CheckedAccessReadPlan,
  groups: readonly string[],
): void {
  switch (request.action) {
    case 'media_upload':
    case 'media_attach':
      requireMedia(request, facts, plan);
      return;
    case 'transfer':
      return;
    case 'channel_consent':
      requireConsent(request, facts, plan);
      return;
    case 'mark_read':
      requireOwnedVersion(request, facts, plan);
      return;
    case 'close':
      requireClose(request, facts, plan.actorUserId);
      return;
    case 'start':
    case 'takeover':
      requireClaim(request, facts, plan, groups);
  }
}
function requireClaim(
  request: Readonly<{ claimGroupId?: string }>,
  facts: SessionResourceFacts,
  plan: CheckedAccessReadPlan,
  groups: readonly string[],
): void {
  if (facts.activeSession?.ownerUserId === plan.actorUserId || facts.currentGroupId !== null)
    return;
  if (request.claimGroupId === undefined || !groups.includes(request.claimGroupId))
    throw new SessionClaimGroupRequiredError();
}
export function consentAuthorityStamp(plan: CheckedAccessReadPlan): string {
  const input = [
    'messagebox-channel-consent-authority-v1',
    plan.tenantId,
    plan.actorUserId,
    String(plan.lifecycleRevision),
    String(plan.membershipRevision),
    String(plan.credentialRevision),
    String(plan.authRevision),
    String(plan.accessRevision),
    String(plan.configVersion),
  ];
  return createHash('sha256').update(JSON.stringify(input)).digest('hex');
}
