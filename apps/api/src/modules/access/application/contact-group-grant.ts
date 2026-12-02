import type { TransactionScope } from '#platform/database/transaction-scope';
import type { CheckedAccessReadPlan } from './access-read-plan.js';

export interface ContactGroupRequest {
  readonly groupId?: string | null;
}
export interface CheckedContactGroupGrant {
  readonly purpose: 'create_contact';
  readonly groupId: string | null;
  readonly authority: CheckedAccessReadPlan;
}
/** Omitted group chooses the first eligible catalog entry in database name/id order. */
export abstract class ContactGroupGrantFacade {
  abstract authorize(
    scope: TransactionScope,
    context: unknown,
    request: ContactGroupRequest,
  ): Promise<object>;
  abstract authorizeBinding(
    scope: TransactionScope,
    context: unknown,
    sourceResource: unknown,
  ): Promise<object>;
  abstract revalidate(scope: TransactionScope, grant: unknown): Promise<CheckedContactGroupGrant>;
}
