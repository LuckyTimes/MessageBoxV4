import { MessageBoxUuid } from '@app/contracts';
import { isWhatsAppCommunityId, type ProviderAccount } from '#modules/connections';
import type { LockKey, LockMode, TransactionScope } from '#platform/database/transaction-scope';
import type {
  CommunityDialogCandidate,
  CommunityDialogLookup,
  CommunityLookup,
} from './community-dialog-reader.js';

import type { SessionState } from './session-state.facade.js';

export function validLookup(scope: TransactionScope, input: CommunityLookup): boolean {
  const peerId = communityPeerId(input);
  return (
    input.account.tenantId === scope.tenantId &&
    input.account.provider === 'whatsapp' &&
    MessageBoxUuid.safeParse(input.account.accountId).success &&
    (isWhatsAppCommunityId(peerId) ||
      (!('destination' in input && input.destination.kind === 'root') &&
        isWhatsAppCommunityId(peerId, 'channel'))) &&
    ('sourceSubjectId' in input
      ? MessageBoxUuid.safeParse(input.sourceSubjectId).success
      : input.subjectScope.kind !== 'dialog_iframe' ||
        MessageBoxUuid.safeParse(input.subjectScope.subjectId).success)
  );
}

export function accountMatches(
  expected: CommunityDialogLookup['account'],
  current: ProviderAccount | null,
): boolean {
  return (
    current?.id === expected.accountId &&
    current.tenantId === expected.tenantId &&
    current.provider === expected.provider &&
    !current.archived &&
    current.configVersion === expected.configVersion &&
    current.resourceRevision === expected.resourceRevision &&
    current.accountGeneration === expected.accountGeneration
  );
}

export function communityPeerKind(peerId: string): 'channel' | 'group' {
  return isWhatsAppCommunityId(peerId, 'channel') ? 'channel' : 'group';
}

export function communityPeerId(input: CommunityLookup): string {
  return 'destination' in input ? input.destination.peerId : input.childId;
}

export function subjectLock(tenantId: string, subjectId: string): LockKey {
  return Object.freeze({
    rank: 30,
    namespace: 'messaging-subject',
    tenantId,
    resourceId: subjectId,
    mode: 'shared',
  });
}

export function matchesState(
  candidate: CommunityDialogCandidate,
  state: SessionState | null,
): boolean {
  return (
    state?.subject_id === candidate.subjectId &&
    state.dialog_generation === candidate.generation &&
    state.subject_version === candidate.version &&
    state.assignment_version === candidate.assignmentVersion
  );
}

export function hasSubjectLock(scope: TransactionScope, id: string, mode: LockMode): boolean {
  return scope.locks.some(
    (lock) =>
      lock.rank === 30 &&
      lock.namespace === 'messaging-subject' &&
      lock.tenantId === scope.tenantId &&
      lock.resourceId === id &&
      (mode === 'shared' || lock.mode === 'exclusive'),
  );
}
