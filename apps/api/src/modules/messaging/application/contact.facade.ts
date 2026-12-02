import type { TransactionScope } from '#platform/database/transaction-scope';
import type { ContactPhones } from '../domain/contact.entity.js';

export interface ContactCard {
  readonly id: string;
  readonly displayName: string;
  readonly phones: ContactPhones;
  readonly subjectVersion: number;
}
export interface CreateContactCard {
  readonly contactId: string;
  readonly displayName: string;
  readonly phones: unknown;
  readonly groupId?: string | null;
  readonly correlationId: string;
}
/** Messaging-internal card authority, not a mutation/history grant or transaction owner. */
export abstract class ContactFacade {
  abstract find(
    scope: TransactionScope,
    plan: unknown,
    contactId: string,
  ): Promise<ContactCard | null>;
  abstract create(
    scope: TransactionScope,
    proof: unknown,
    input: CreateContactCard,
  ): Promise<ContactCard>;
}
/** Owning read adapter; both paths require genuine current same-scope authority. */
export abstract class ContactCardReader {
  abstract find(
    scope: TransactionScope,
    plan: unknown,
    contactId: string,
  ): Promise<ContactCard | null>;
  abstract findCurrent(
    scope: TransactionScope,
    proof: unknown,
    contactId: string,
  ): Promise<ContactCard | null>;
}
