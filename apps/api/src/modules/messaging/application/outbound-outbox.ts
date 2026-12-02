import type { TransactionScope } from '#platform/database/transaction-scope';
import type { OutboundClaim, OutboundClaimRequest } from '../domain/outbound-outbox.js';

/** Internal persistence participant. Caller must separately acquire current worker/send authority.
 * No method calls a provider, proves a remote result or grants retry permission. */
export abstract class OutboundOutboxRepository {
  abstract claim(
    scope: TransactionScope,
    request: OutboundClaimRequest,
  ): Promise<OutboundClaim | null>;
  /** Commit the uncertain boundary BEFORE provider initiation. Never call send inside this scope. */
  abstract markSending(scope: TransactionScope, claim: OutboundClaim): Promise<boolean>;
}
