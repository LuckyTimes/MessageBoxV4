import type { TransactionScope } from '#platform/database/transaction-scope';
import type { ContactPhones } from '../domain/contact.entity.js';

export interface ContactListIdentity {
  readonly messenger: 'telegram' | 'whatsapp' | 'max';
  readonly external_peer_id: string;
  readonly username: string | null;
  readonly phone: string | null;
}
export interface ContactListItem {
  readonly id: string;
  readonly display_name: string;
  readonly phones: ContactPhones;
  readonly identities: readonly ContactListIdentity[];
}
export interface ContactListSnapshot {
  readonly items: readonly ContactListItem[];
  readonly nowEpochSeconds: number;
}

export abstract class ContactListRepository {
  abstract snapshot(
    scope: TransactionScope,
    plan: unknown,
    query: string,
  ): Promise<ContactListSnapshot>;
}
