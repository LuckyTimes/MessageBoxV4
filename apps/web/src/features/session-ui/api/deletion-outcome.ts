import { MessageBoxDeletionCommandResponse } from '@app/contracts';
import type { MessageBoxDeletionCommandRequest } from '@app/contracts';
import { HttpFailure, requestJson } from '#shared/api';
import type { SessionContext } from '../index';
import { subjectPath, verifyDeletion } from './requests';
import type { DeletionOperation, SubjectRevision } from './requests';

export type DeletionAttempt = Readonly<{
  before: Readonly<SubjectRevision>;
  body: Readonly<MessageBoxDeletionCommandRequest>;
}>;

export async function readDeletionOutcome(
  { scope, current }: SessionContext,
  { before, body }: DeletionAttempt,
  signal: AbortSignal,
): Promise<DeletionOperation> {
  if (before.subject_id !== current.subject_id) throw new HttpFailure('closed');
  // The frozen command key consists of lowercase hexadecimal characters.
  const originalSendKey = btoa(body.idempotency_key).replace(/=+$/u, '');
  const response = await requestJson({
    scope,
    signal,
    credentials: scope.cabinet?.credentials() ?? { mode: 'local' },
    endpoint: subjectPath(before.subject_id) + 'deletion-command-outcome',
    originalSendKey,
    schema: MessageBoxDeletionCommandResponse,
  });
  verifyDeletion(before, body.operation, response);
  if (response.current.subject_version < current.subject_version) throw new HttpFailure('protocol');
  return body.operation;
}
