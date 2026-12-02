import { DomainError } from '#shared/domain/domain-error';

export interface ProvisioningIdentity {
  readonly deploymentId: string;
  readonly platformPrincipalId: string;
  readonly intentKey: string;
  readonly operationId: string;
  readonly tenantId: string;
  readonly ownerId: string;
}

export interface ProvisioningFingerprint {
  readonly keyId: string;
  readonly digest: string;
}

export type ProvisioningState = 'reserved' | 'completed';

export class ProvisioningIntentConflict extends DomainError {
  readonly code = 'IDEMPOTENCY_CONFLICT';
  readonly kind = 'conflict';

  constructor() {
    super('Provisioning intent conflicts with the request');
  }
}

export class InvalidProvisioningIntent extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';

  constructor() {
    super('Invalid provisioning intent');
  }
}

/** Durable intent data is never platform authorization or a transaction proof. */
export class ProvisioningIntent {
  private constructor(
    readonly identity: Readonly<ProvisioningIdentity>,
    readonly fingerprint: Readonly<ProvisioningFingerprint>,
    readonly state: ProvisioningState,
  ) {}

  static reserve(
    identity: ProvisioningIdentity,
    fingerprint: ProvisioningFingerprint,
  ): ProvisioningIntent {
    if (
      !Object.values(identity).every((value) => typeof value === 'string' && value.length > 0) ||
      !fingerprint.keyId ||
      !fingerprint.digest
    ) {
      throw new InvalidProvisioningIntent();
    }
    return new ProvisioningIntent(
      Object.freeze({ ...identity }),
      Object.freeze({ ...fingerprint }),
      'reserved',
    );
  }

  matchRequest(fingerprint: ProvisioningFingerprint): ProvisioningState {
    if (
      fingerprint.keyId !== this.fingerprint.keyId ||
      fingerprint.digest !== this.fingerprint.digest
    ) {
      throw new ProvisioningIntentConflict();
    }
    return this.state;
  }

  complete(result: Readonly<{ tenantId: string; ownerId: string }>): ProvisioningIntent {
    if (result.tenantId !== this.identity.tenantId || result.ownerId !== this.identity.ownerId) {
      throw new ProvisioningIntentConflict();
    }
    if (this.state === 'completed') return this;
    return new ProvisioningIntent(this.identity, this.fingerprint, 'completed');
  }
}
