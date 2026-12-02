import type { PlatformControlScope } from './platform-control.js';
import type { TransactionScope } from './transaction-scope.js';

export type PlatformIdentity = Readonly<{ principalId: string; sessionDigest: string }>;
export abstract class IdentityPlatformVerifier {
  abstract resolve(proof: unknown): PlatformIdentity;
  abstract revalidate(scope: PlatformControlScope, proof: unknown): Promise<void>;
}
export abstract class PlatformIdentityRegistration {
  abstract registerIdentityVerifier(verifier: IdentityPlatformVerifier): void;
}
export abstract class PlatformProvisioningPermission {
  abstract requireProvisioning(scope: PlatformControlScope, proof: unknown): Promise<void>;
}
export abstract class PlatformPermissionRegistration {
  abstract registerPermission(permission: PlatformProvisioningPermission): void;
}
export type ProvisioningInvocation = Readonly<{
  admission: unknown;
  deploymentId: string;
  intentKey: string;
}>;
export type ProvisioningTenant = Readonly<{
  operationId: string;
  tenantId: string;
  ownerId: string;
}>;
/** Fixed startup workflow owns opaque request intents and all business orchestration. */
export abstract class PlatformProvisioningWorkflow {
  abstract resolve(intent: unknown): ProvisioningInvocation;
  abstract reserve(scope: PlatformControlScope, intent: unknown): Promise<void>;
  /** null means a verified matching completed replay; never a caller supplied tenant. */
  abstract prepare(
    scope: PlatformControlScope,
    intent: unknown,
  ): Promise<ProvisioningTenant | null>;
  abstract apply(
    control: PlatformControlScope,
    tenant: TransactionScope,
    intent: unknown,
  ): Promise<void>;
}
export abstract class PlatformProvisioningRegistration {
  abstract registerWorkflow(workflow: PlatformProvisioningWorkflow): void;
}
export abstract class PlatformProvisioningPort {
  abstract reserve(intent: unknown, signal?: AbortSignal): Promise<void>;
  abstract apply(intent: unknown, signal?: AbortSignal): Promise<void>;
}
export type ProvisioningCompletion = Readonly<Record<string, never>>;
export interface ProvisioningCompletionIssuer {
  complete(scope: TransactionScope): ProvisioningCompletion;
}
export abstract class ProvisioningCompletionProducer {
  abstract bindIssuer(issuer: ProvisioningCompletionIssuer): void;
  abstract revalidate(scope: TransactionScope, receipt: ProvisioningCompletion): Promise<void>;
}
export abstract class ProvisioningCompletionRegistration {
  abstract registerOwner(producer: ProvisioningCompletionProducer): void;
  abstract registerAccess(producer: ProvisioningCompletionProducer): void;
}
export abstract class ProvisioningCompletionPort {
  abstract requirePair(
    scope: TransactionScope,
    owner: ProvisioningCompletion,
    access: ProvisioningCompletion,
  ): Promise<void>;
  abstract requireProvisioning(
    scope: TransactionScope,
  ): ProvisioningTenant & Readonly<{ principalId: string }>;
}

export abstract class PlatformSessionReadPort {
  abstract verify(proof: unknown, signal?: AbortSignal): Promise<void>;
}
