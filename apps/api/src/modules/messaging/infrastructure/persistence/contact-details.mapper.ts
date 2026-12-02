import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxSubjectVersion,
  MessageBoxAssignmentVersion,
  MessageBoxDialogGeneration,
  MessageBoxContactIdentity,
} from '@app/contracts';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { ContactDetailsSnapshot } from '../../application/contact-details.js';
import { decodeStoredContactPhones } from '../../domain/contact-json.decoder.js';

const conversation = z.strictObject({
  id: MessageBoxUuid,
  accountId: MessageBoxUuid,
  externalConversationId: z.string(),
  kind: z.enum(['direct', 'group', 'channel', 'unknown']),
  identity: MessageBoxContactIdentity,
});
const responsibility = z
  .union([
    z.strictObject({ state: z.literal('none') }),
    z.strictObject({
      state: z.literal('active'),
      sessionId: MessageBoxUuid,
      ownerUserId: MessageBoxUuid,
      groupId: MessageBoxUuid,
    }),
  ])
  .nullable();
const details = z.strictObject({
  id: MessageBoxUuid,
  displayName: z.string(),
  phones: z.string(),
  currentGroupId: MessageBoxUuid.nullable(),
  versions: z.strictObject({
    subjectVersion: MessageBoxSubjectVersion,
    assignmentVersion: MessageBoxAssignmentVersion,
    dialogGeneration: MessageBoxDialogGeneration,
  }),
  conversations: z.array(conversation),
  responsibility,
});
export function restoreContactDetails(value: unknown): ContactDetailsSnapshot {
  const parsed = details.safeParse(value);
  if (!parsed.success) throw new DatabaseUnavailableError();
  try {
    const { versions, ...item } = parsed.data;
    return Object.freeze({
      ...item,
      ...versions,
      phones: decodeStoredContactPhones(item.phones),
      conversations: Object.freeze(
        item.conversations.map((row) =>
          Object.freeze({
            ...row,
            identity: Object.freeze(row.identity),
          }),
        ),
      ),
      responsibility: item.responsibility === null ? null : Object.freeze(item.responsibility),
      historyVisibility: Object.freeze({
        policy: 'current-and-historical-v1',
        rule: 'current-subject-and-historical-groups',
      }),
    });
  } catch (error: unknown) {
    if (error instanceof TypeError || error instanceof SyntaxError)
      throw new DatabaseUnavailableError();
    throw error;
  }
}
