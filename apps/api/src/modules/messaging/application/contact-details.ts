import { MessageBoxUuid } from '@app/contracts';
import type { MessageBoxContactIdentity } from '@app/contracts';
import { DomainError } from '#shared/domain/domain-error';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { ContactPhones } from '../domain/contact.entity.js';
import { InvalidContactError } from '../domain/contact.entity.js';

export type ContactConversation = Readonly<{
  id: string;
  accountId: string;
  externalConversationId: string;
  kind: 'direct' | 'group' | 'channel' | 'unknown';
  identity: Readonly<MessageBoxContactIdentity>;
}>;
export type ContactResponsibility =
  | null
  | Readonly<{ state: 'none' }>
  | Readonly<{ state: 'active'; sessionId: string; ownerUserId: string; groupId: string }>;
export type ContactDetailsSnapshot = Readonly<{
  id: string;
  displayName: string;
  phones: ContactPhones;
  currentGroupId: string | null;
  subjectVersion: number;
  assignmentVersion: number;
  dialogGeneration: number;
  conversations: readonly ContactConversation[];
  responsibility: ContactResponsibility;
  historyVisibility: Readonly<{
    policy: 'current-and-historical-v1';
    rule: 'current-subject-and-historical-groups';
  }>;
}>;

export function canonicalContactDetailsId(value: unknown): string {
  const parsed = MessageBoxUuid.safeParse(value);
  if (!parsed.success) throw new InvalidContactError();
  return parsed.data.toLowerCase();
}
export abstract class ContactDetailsReader {
  abstract find(
    scope: TransactionScope,
    plan: unknown,
    id: string,
  ): Promise<ContactDetailsSnapshot | null>;
}
export class ContactDetailsUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Contact is unavailable');
  }
}
