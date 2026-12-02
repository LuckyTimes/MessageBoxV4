import { MessageBoxUuid } from '@app/contracts';
import { DomainError } from '#shared/domain/domain-error';
import type { AccessActor } from '../domain/access-policy.js';
import type { CurrentAccessAuthority } from './access-context.js';
import type { CurrentAccessFacts } from './access-policy.js';
import { AccessDeniedError } from './access-policy.js';
import type { ReplyPolicyRequest, CurrentSendAccountFlags } from './send-eligibility.facade.js';
class InvalidSendEligibilityRequest extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid send policy request.');
  }
}
export function captureAccountIds(ids: readonly string[]): readonly string[] {
  const result = ids.map((id) => {
    const parsed = MessageBoxUuid.safeParse(id);
    if (!parsed.success) throw new InvalidSendEligibilityRequest();
    return parsed.data.toLowerCase();
  });
  if (new Set(result).size !== result.length) throw new InvalidSendEligibilityRequest();
  return Object.freeze(result);
}
export function captureReply(input: ReplyPolicyRequest): ReplyPolicyRequest {
  const accountId = captureAccountIds([input.linkedAccount.accountId])[0];
  if (accountId === undefined) throw new InvalidSendEligibilityRequest();
  return Object.freeze({
    subjectFacts: Object.freeze({
      ...input.subjectFacts,
      conversationAccountGroupIds: Object.freeze([
        ...input.subjectFacts.conversationAccountGroupIds,
      ]),
    }),
    linkedAccount: Object.freeze({
      ...input.linkedAccount,
      accountId,
    }),
    originalReplyFacts:
      input.originalReplyFacts === null ? null : Object.freeze({ ...input.originalReplyFacts }),
    activeResponsibility:
      input.activeResponsibility === null ? null : Object.freeze({ ...input.activeResponsibility }),
  });
}
export function requireSameSendAuthority(
  before: CurrentAccessAuthority,
  after: CurrentAccessAuthority,
): void {
  const a = before.actor,
    b = after.actor;
  if (
    a.tenantId !== b.tenantId ||
    a.userId !== b.userId ||
    a.configVersion !== b.configVersion ||
    a.membershipRevision !== b.membershipRevision ||
    a.credentialRevision !== b.credentialRevision ||
    a.authRevision !== b.authRevision ||
    before.workspace.lifecycleRevision !== after.workspace.lifecycleRevision
  )
    throw new AccessDeniedError();
}
export function currentSendActor(
  authority: CurrentAccessAuthority,
  facts: CurrentAccessFacts,
): AccessActor {
  return Object.freeze({
    tenantId: authority.actor.tenantId,
    userId: authority.actor.userId,
    role: authority.actor.role,
    isTenantActive: true,
    isUserEnabled: authority.actor.userEnabled,
    isMembershipEnabled: authority.actor.membershipEnabled,
    groupIds: facts.userGroupIds,
    sendPolicy: facts.sendPolicy,
  });
}
export function currentlySendable(flags: CurrentSendAccountFlags | undefined): boolean {
  return flags?.enabled === true && flags.nativeConnected === true && !flags.archived;
}
