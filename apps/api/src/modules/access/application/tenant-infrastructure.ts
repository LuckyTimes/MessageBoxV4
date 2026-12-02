import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  InfrastructureFacts,
  InfrastructureIdentity,
  InfrastructureRequest,
  InfrastructureUse,
} from '../domain/tenant-infrastructure.js';

export type {
  InfrastructureFacts,
  InfrastructureIdentity,
  InfrastructureRequest,
  InfrastructureUse,
  InfrastructureKind,
  InfrastructureProvider,
} from '../domain/tenant-infrastructure.js';

export interface InfrastructureIssuer {
  issue(scope: TransactionScope, reference: string, facts: InfrastructureFacts): object;
}
/**
 * A fixed owning adapter authorizes the actual resource/action before issuing.
 * requireCurrent repeats that authorization under the same tenant/resource fences.
 * Provider facts retain T20 account identity; subject storage uses T30 subject identity.
 * Subject owners must authorize the actual action and reload current subject/generation
 * before issue and on requireCurrent; neither registration nor a read proof grants write.
 * This is a restriction boundary, not account existence, content or dispatch admission.
 */
export interface InfrastructureProducer {
  bindIssuer(issuer: InfrastructureIssuer): void;
  requireCurrent(
    scope: TransactionScope,
    reference: string,
    use: InfrastructureUse,
  ): Promise<InfrastructureFacts>;
}
export abstract class TenantInfrastructureRegistration {
  /** Fixed owners coexist; each issuer and proof remains bound to its registering owner. */
  abstract registerProducer(producer: InfrastructureProducer): void;
}
/** Logical identities are not physical paths, durable job grants or DispatchPermits. */
export abstract class TenantInfrastructureFacade {
  abstract resolve(
    scope: TransactionScope,
    context: unknown,
    proof: unknown,
    request: InfrastructureRequest,
  ): Promise<object>;
  abstract revalidate(scope: TransactionScope, handle: unknown): Promise<InfrastructureIdentity>;
}
