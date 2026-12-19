import type { TransactionScope } from '#platform/database/transaction-scope';
import type { AccessContextRequest } from './access-policy.js';
import type { CheckedRevocationAuthority, RevocationUse } from '../domain/revocation.js';

export type { CheckedRevocationAuthority, RevocationUse } from '../domain/revocation.js';

/**
 * A process-local continuation restricts current authority; it is not a resource
 * permission, durable job admission, dispatch permit or post-commit publication grant.
 * Every checkpoint requires a new genuine scope with the same actor and T10 fence.
 */
export abstract class RevocationFacade {
  abstract capture(
    scope: TransactionScope,
    request: AccessContextRequest,
    use: RevocationUse,
  ): Promise<object>;
  abstract checkpoint(
    scope: TransactionScope,
    continuation: unknown,
    use: RevocationUse,
  ): Promise<CheckedRevocationAuthority>;
  abstract retire(continuation: unknown): void;
}

export type {
  IntegrationRevocationState,
  CheckedIntegrationRevocationAuthority,
} from '../domain/revocation.js';
import type {
  IntegrationRevocationState,
  CheckedIntegrationRevocationAuthority,
} from '../domain/revocation.js';

/**
 * Fixed startup owner, not a caller callback. On EVERY call authenticate the ORIGINAL
 * opaque context, current epoch, expiry and tombstones in this scope. Reject copies,
 * serialized principals and cookie fallback. All authority writers take T10 exclusive.
 * The producer remains responsible for genuine admission and operation ACL.
 */
export interface IntegrationRevocationProducer {
  requireCurrent(
    scope: TransactionScope,
    opaqueContext: unknown,
  ): Promise<IntegrationRevocationState>;
}
export abstract class IntegrationRevocationRegistration {
  abstract registerProducer(producer: IntegrationRevocationProducer): void;
}
/**
 * Additional veto only: neither method authenticates requests, selects tenant/actor,
 * grants resource access, restores old tokens/jobs nor creates a DispatchPermit.
 * Call only alongside independent owner admission and operation ACL. A live genuine
 * scope and the original owner-authenticated context are required on every load.
 * Results cannot grant effects after transaction end; reacquire current checks.
 */
export abstract class IntegrationRevocationFacade {
  abstract capture(
    scope: TransactionScope,
    opaqueContext: unknown,
    use: RevocationUse,
  ): Promise<object>;
  abstract checkpoint(
    scope: TransactionScope,
    continuation: unknown,
    use: RevocationUse,
  ): Promise<CheckedIntegrationRevocationAuthority>;
  abstract retire(continuation: unknown): void;
}

export abstract class SubscriptionAuthorityReader {
  abstract load(
    scope: TransactionScope,
  ): Promise<import('../domain/revocation.js').RevocationLocalState>;
}
