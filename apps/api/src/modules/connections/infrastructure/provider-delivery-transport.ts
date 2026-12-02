import { Injectable } from '@nestjs/common';
import {
  DeliveryObservationTransport,
  DeliveryObservationUnavailableError,
  type DeliveryAttemptSnapshot,
} from '../domain/delivery-observation.js';
import { ProviderDeliveryOrigins } from './provider-delivery-origins.js';
import { CurrentProviderOutboundRegistration } from './provider-outbound-registration.js';

function requireActive(signal: AbortSignal): void {
  if (signal.aborted) throw new DeliveryObservationUnavailableError();
}
/** Fresh scoped origins; existing delivery authority remains the only evidence validator. */
@Injectable()
export class RegisteredDeliveryObservationTransport extends DeliveryObservationTransport {
  constructor(
    private readonly origins: ProviderDeliveryOrigins,
    private readonly registry: CurrentProviderOutboundRegistration,
  ) {
    super();
  }
  async lookup(snapshot: DeliveryAttemptSnapshot, signal: AbortSignal): Promise<unknown> {
    const origin = this.origins.take(snapshot);
    requireActive(signal);
    if (this.registry.requireBackend(origin.route.provider) !== origin.backend)
      throw new DeliveryObservationUnavailableError();
    const result = await origin.backend.byKey(origin.route, snapshot, signal);
    requireActive(signal);
    if (
      this.registry.requireBackend(origin.route.provider) !== origin.backend ||
      result.status !== 'observed'
    )
      throw new DeliveryObservationUnavailableError();
    // The existing authority validates every field and exact immutable snapshot before minting.
    return result.candidate;
  }

  async verifyEvent(reference: unknown, signal: AbortSignal): Promise<unknown> {
    requireActive(signal);
    if (typeof reference !== 'object' || reference === null)
      throw new DeliveryObservationUnavailableError();
    const owner = this.registry.eventSource(reference);
    const result = await owner.source.verifyEvent(reference, signal);
    const current = this.registry.eventSource(reference);
    requireActive(signal);
    if (
      current.source !== owner.source ||
      current.evidenceKind !== owner.evidenceKind ||
      result.status !== 'observed' ||
      result.candidate.evidenceKind !== owner.evidenceKind
    )
      throw new DeliveryObservationUnavailableError();
    return result.candidate;
  }
}
