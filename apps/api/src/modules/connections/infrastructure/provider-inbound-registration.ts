import { Injectable } from '@nestjs/common';
import {
  ProviderInboundRegistration,
  type ProviderInboundBackend,
  type MessagingInboxIssuer,
} from '../application/provider-inbound.facade.js';
import type { Provider } from '../domain/provider-contract.js';
import { ProviderInboundUnavailableError } from '../domain/provider-inbound.js';
import { captureProvider } from './provider-outbound-validation.js';
import { ProviderInboundAuthority } from './provider-inbound-authority.js';
@Injectable()
export class CurrentProviderInboundRegistration extends ProviderInboundRegistration {
  private readonly backends = new Map<Provider, ProviderInboundBackend>();
  private sealed = false;
  constructor(private readonly authority: ProviderInboundAuthority) {
    super();
  }
  register(backend: ProviderInboundBackend): void {
    const provider = captureProvider(backend.provider);
    if (this.sealed || this.backends.has(provider) || [...this.backends.values()].includes(backend))
      throw new ProviderInboundUnavailableError();
    this.backends.set(provider, backend);
  }
  registerMessaging048(): MessagingInboxIssuer {
    if (this.sealed) throw new ProviderInboundUnavailableError();
    return this.authority.registerOwner();
  }
  requireBackend(provider: Provider): ProviderInboundBackend {
    this.sealed = true;
    const backend = this.backends.get(captureProvider(provider));
    if (backend?.provider !== provider) throw new ProviderInboundUnavailableError();
    return backend;
  }
}
