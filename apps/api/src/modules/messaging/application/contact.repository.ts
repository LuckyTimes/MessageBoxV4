import type { TransactionScope } from '#platform/database/transaction-scope';
import type { Contact } from '../domain/contact.entity.js';

/** Owning persistence only; application authorization must precede every call. */
export abstract class ContactRepository {
  abstract create(scope: TransactionScope, contact: Contact): Promise<Contact>;
  abstract find(scope: TransactionScope, subjectId: string): Promise<Contact | null>;
}
