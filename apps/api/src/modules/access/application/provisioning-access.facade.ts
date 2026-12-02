import type { TransactionScope } from '#platform/database/transaction-scope';
import type { ProvisioningCompletion } from '#platform/database/platform-provisioning';

export abstract class ProvisioningAccessFacade {
  abstract initialize(scope: TransactionScope): Promise<ProvisioningCompletion>;
}
