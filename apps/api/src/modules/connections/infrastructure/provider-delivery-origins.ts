import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { DeliveryAttemptSnapshot } from '../domain/delivery-observation.js';
import { DeliveryObservationUnavailableError } from '../domain/delivery-observation.js';
import type { NativeRoute } from '../domain/provider-outbound.js';
import type { ProviderOutboundBackend } from '../application/provider-outbound-registration.js';
import { CurrentOutboundAccounts } from './provider-outbound-accounts.js';
import { CurrentProviderOutboundRegistration } from './provider-outbound-registration.js';

type PreparedOrigin = Readonly<{ route: NativeRoute; backend: ProviderOutboundBackend }>;
@Injectable()
export class ProviderDeliveryOrigins {
  private readonly origins = new WeakMap<DeliveryAttemptSnapshot, PreparedOrigin>();
  constructor(
    private readonly accounts: CurrentOutboundAccounts,
    private readonly registry: CurrentProviderOutboundRegistration,
  ) {}
  async prepare(scope: TransactionScope, snapshot: DeliveryAttemptSnapshot): Promise<void> {
    const captured = await this.accounts.captureLookup(scope, snapshot);
    const backend = this.registry.requireBackend(captured.route.provider);
    await this.accounts.requireSame(scope, captured);
    this.origins.set(snapshot, Object.freeze({ route: captured.route, backend }));
  }
  /** Only the exact authority-owned snapshot exposed after committed prepare can reach this path. */
  take(snapshot: DeliveryAttemptSnapshot): PreparedOrigin {
    const origin = this.origins.get(snapshot);
    this.origins.delete(snapshot);
    if (!origin) throw new DeliveryObservationUnavailableError();
    return origin;
  }
}
