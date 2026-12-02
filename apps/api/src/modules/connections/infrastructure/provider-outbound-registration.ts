import { Injectable } from '@nestjs/common';
import type { SessionLockHandle, TransactionScope } from '#platform/database/transaction-scope';
import {
  ProviderOutboundRegistration,
  ProviderDispatchOwnerRegistration,
  type ProviderOutboundBackend,
  type ProviderDeliveryEventSource,
  type MessagingDispatchIssuer,
} from '../application/provider-outbound-registration.js';
import {
  ProviderOutboundUnavailableError,
  type CommittedDispatch,
  type DispatchObservation,
  type DispatchResultAuthorization,
  type CheckedDispatchOutcome,
  type DispatchReadbackRecord,
  type DispatchUnknownReason,
} from '../domain/provider-outbound.js';
import type { Provider } from '../domain/provider-contract.js';
import { captureProvider } from './provider-outbound-validation.js';
import { ProviderDispatchAuthority } from './provider-dispatch-authority.js';

type EventSource = Readonly<{
  source: ProviderDeliveryEventSource;
  evidenceKind: 'provider_receipt' | 'dispatch_no_initiation';
}>;

/** Fixed backend/source identities only. Per-operation account origins are owned by A2/A3. */
@Injectable()
export class CurrentProviderOutboundRegistration
  extends ProviderOutboundRegistration
  implements ProviderDispatchOwnerRegistration
{
  private readonly backends = new Map<Provider, ProviderOutboundBackend>();
  private readonly invocations = new WeakMap<object, ProviderOutboundBackend>();
  private dispatchSource: ProviderDeliveryEventSource | undefined;
  private sealed = false;
  constructor(private readonly authority: ProviderDispatchAuthority) {
    super();
  }

  register(backend: ProviderOutboundBackend): void {
    const provider = captureProvider(backend.provider);
    if (
      this.sealed ||
      this.backends.has(provider) ||
      backend === this.dispatchSource ||
      [...this.backends.values()].some((registered) => registered === backend)
    )
      throw new ProviderOutboundUnavailableError();
    this.backends.set(provider, backend);
  }

  registerDispatchEvidenceSource(source: ProviderDeliveryEventSource): void {
    if (
      this.sealed ||
      this.dispatchSource ||
      [...this.backends.values()].some((backend) => backend === source)
    )
      throw new ProviderOutboundUnavailableError();
    this.dispatchSource = source;
  }

  registerMessaging047(): MessagingDispatchIssuer {
    if (this.sealed) throw new ProviderOutboundUnavailableError();
    return this.authority.registerOwner();
  }

  requireBackend(provider: Provider): ProviderOutboundBackend {
    this.sealed = true;
    const backend = this.backends.get(captureProvider(provider));
    if (!backend || captureProvider(backend.provider) !== provider)
      throw new ProviderOutboundUnavailableError();
    return backend;
  }

  takeDispatch(handle: SessionLockHandle, token: CommittedDispatch): DispatchReadbackRecord {
    this.sealed = true;
    const origin = this.authority.takeDispatch(handle, token);
    this.invocations.set(token, this.requireBackend(origin.provider));
    return origin;
  }

  recordInvocation(
    token: CommittedDispatch,
    backend: ProviderOutboundBackend,
    runtimeEpoch: string,
    result: unknown,
  ): DispatchObservation {
    if (
      this.invocations.get(token) !== backend ||
      ![...this.backends].some(
        ([provider, registered]) =>
          registered === backend && captureProvider(registered.provider) === provider,
      )
    )
      throw new ProviderOutboundUnavailableError();
    this.invocations.delete(token);
    return this.authority.recordInvocation(token, { runtimeEpoch, result });
  }

  recordFailure(token: CommittedDispatch, reason: DispatchUnknownReason): DispatchObservation {
    if (!this.invocations.has(token)) throw new ProviderOutboundUnavailableError();
    this.invocations.delete(token);
    return this.authority.recordFailure(token, reason);
  }

  consumeResult(
    scope: TransactionScope,
    authorization: DispatchResultAuthorization,
    observation: DispatchObservation,
  ): CheckedDispatchOutcome {
    return this.authority.consumeResult(scope, authorization, observation);
  }

  eventSource(reference: unknown): EventSource {
    this.sealed = true;
    if (typeof reference !== 'object' || reference === null)
      throw new ProviderOutboundUnavailableError();
    const sources: EventSource[] = [...this.backends]
      .filter(([provider, source]) => source.provider === provider)
      .map(([, source]) => ({ source, evidenceKind: 'provider_receipt' }));
    if (this.dispatchSource)
      sources.push({
        source: this.dispatchSource,
        evidenceKind: 'dispatch_no_initiation',
      });
    const matches = sources.filter(({ source }) => source.ownsEventReference(reference));
    const match = matches[0];
    if (matches.length !== 1 || !match) throw new ProviderOutboundUnavailableError();
    if (
      match.evidenceKind === 'provider_receipt' &&
      ![...this.backends].some(
        ([provider, backend]) =>
          backend === match.source && captureProvider(backend.provider) === provider,
      )
    )
      throw new ProviderOutboundUnavailableError();
    return Object.freeze(match);
  }
}
