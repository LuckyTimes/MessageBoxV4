import { Injectable } from '@nestjs/common';
import { LocalOriginalSessionFacade, type LocalOriginalSessionReference } from '#modules/identity';
import {
  IntegrationDeliveryOrigin,
  type IntegrationDeliveryReference,
} from '#modules/integrations';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';

export type DeliverySessionReference = LocalOriginalSessionReference | IntegrationDeliveryReference;

@Injectable()
export class DeliverySessionOrigin {
  constructor(
    private readonly local: LocalOriginalSessionFacade,
    private readonly integration: IntegrationDeliveryOrigin,
  ) {}

  capture(scope: TransactionScope, proof: unknown): Promise<DeliverySessionReference> {
    return this.integration.ownsLive(proof)
      ? this.integration.capture(scope, proof)
      : this.local.capture(scope, proof);
  }

  isIntegration(proof: unknown): boolean {
    return this.integration.ownsLive(proof);
  }

  recover(reference: unknown): object {
    return this.integration.recover(reference) ?? this.local.recover(reference);
  }

  owns(proof: unknown): boolean {
    return this.integration.owns(proof) || this.local.owns(proof);
  }

  subject(proof: unknown): string | null {
    return this.integration.owns(proof) ? this.integration.subject(proof) : null;
  }

  resolve(proof: unknown): TrustedTenantBinding {
    return this.integration.owns(proof)
      ? this.integration.resolve(proof)
      : this.local.resolve(proof);
  }

  revalidate(scope: TransactionScope, proof: unknown): Promise<void> {
    return this.integration.owns(proof)
      ? this.integration.revalidate(scope, proof)
      : this.local.revalidate(scope, proof);
  }
}
