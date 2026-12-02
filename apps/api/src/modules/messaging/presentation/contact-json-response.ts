import type { ContactDetailsSnapshot } from '../application/contact-details.js';
import {
  MessageBoxCreatedContactResponse,
  MessageBoxContactDetailsResponse,
  MessageBoxContactResponse,
  MessageBoxContactListResponse,
} from '@app/contracts';
import type { ContactSnapshot } from '../domain/contact.entity.js';
import { encodeContactJson } from '../domain/contact-json.encoder.js';
import type { ContactListResult } from '../application/list-contacts.operation.js';

const createdMetadata = MessageBoxCreatedContactResponse.omit({ phones: true });
const contactMetadata = MessageBoxContactResponse.omit({ phones: true });
const listMetadata = MessageBoxContactListResponse.omit({ items: true });
type ContactMetadata = Omit<MessageBoxContactResponse, 'phones'>;

function renderContact(metadata: ContactMetadata, phones: unknown): string {
  const encodedMetadata = JSON.stringify(metadata);
  return encodedMetadata.slice(0, -1) + ',"phones":' + encodeContactJson(phones) + '}';
}
export function createdContactJson(contact: ContactSnapshot): string {
  const metadata = createdMetadata.parse({
    id: contact.id,
    display_name: contact.displayName,
    identities: [],
  });
  return renderContact(metadata, contact.phones);
}
export function contactListJson(result: ContactListResult): string {
  const metadata = listMetadata.parse({ next_cursor: result.next_cursor });
  const items = result.items.map((item) => renderContact(contactMetadata.parse(item), item.phones));
  return (
    '{"items":[' + items.join(',') + '],"next_cursor":' + JSON.stringify(metadata.next_cursor) + '}'
  );
}

const detailsMetadata = MessageBoxContactDetailsResponse.omit({ phones: true });

function detailsResponsibility(value: ContactDetailsSnapshot['responsibility']) {
  if (value === null) return null;
  if (value.state === 'none') return { state: value.state };
  return {
    state: value.state,
    session_id: value.sessionId,
    owner_user_id: value.ownerUserId,
    group_id: value.groupId,
  };
}
export function contactDetailsJson(contact: ContactDetailsSnapshot): string {
  const metadata = detailsMetadata.parse({
    id: contact.id,
    display_name: contact.displayName,
    current_group_id: contact.currentGroupId,
    subject_version: contact.subjectVersion,
    assignment_version: contact.assignmentVersion,
    dialog_generation: contact.dialogGeneration,
    conversations: contact.conversations.map((row) => ({
      id: row.id,
      account_id: row.accountId,
      external_conversation_id: row.externalConversationId,
      kind: row.kind,
      identity: row.identity,
    })),
    responsibility: detailsResponsibility(contact.responsibility),
    history_visibility: contact.historyVisibility,
  });
  const encoded = JSON.stringify(metadata);
  return encoded.slice(0, -1) + ',"phones":' + encodeContactJson(contact.phones) + '}';
}
