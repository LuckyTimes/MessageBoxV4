import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import type { LocalMutationHeaders } from '#modules/identity';
import type { BindingVersion, BindingTransition } from '../domain/contact-binding.js';
import type { SessionState } from './session-state.facade.js';
import type { ContactCard } from './contact.facade.js';
import type { ContactPhones } from '../domain/contact.entity.js';

export type ContactBindingTarget =
  | Readonly<{ kind: 'existing'; contactId: string; expected: BindingVersion }>
  | Readonly<{ kind: 'new'; displayName: string; phones: ContactPhones }>;
export interface ContactBindingCommand {
  readonly conversationId: string;
  readonly sourceSubjectId: string;
  readonly accountId: string;
  readonly expectedSource: BindingVersion;
  readonly idempotencyKey: string;
  readonly target: ContactBindingTarget;
}
export interface BindingExecution {
  readonly command: ContactBindingCommand;
  readonly targetSubjectId: string;
  readonly requestHash: string;
  readonly sourceIntentId: string;
  readonly targetIntentId: string;
}
export type ContactBindingResponse =
  | Readonly<{ status: 'access_revoked' }>
  | Readonly<{
      status: 'bound';
      outcome: Readonly<{ conversationId: string; targetSubjectId: string; targetVersion: number }>;
      current: SessionState;
      contact: ContactCard;
    }>;
export interface BindingPersistenceChange {
  readonly execution: BindingExecution;
  readonly transition: BindingTransition;
  readonly sourceKind: 'contact' | 'conversation';
}
export abstract class ContactBindingRepository {
  abstract route(scope: TransactionScope, execution: BindingExecution): Promise<string | null>;
  abstract kind(
    scope: TransactionScope,
    subjectId: string,
  ): Promise<'contact' | 'conversation' | null>;
  abstract apply(scope: TransactionScope, change: BindingPersistenceChange): Promise<void>;
}
export interface BindingCreation {
  readonly execution: BindingExecution;
  readonly sourceResource: object;
  readonly sourceGroupId: string | null;
  readonly binding: TrustedTenantBinding;
}
export abstract class ContactBindingFacade {
  abstract execute(
    headers: LocalMutationHeaders,
    input: ContactBindingCommand,
  ): Promise<ContactBindingResponse>;
  /** Caller supplies genuine context and the complete original ordered lock plan. */
  abstract executeInScope(
    scope: TransactionScope,
    context: unknown,
    execution: BindingExecution,
  ): Promise<ContactBindingResponse>;
}
