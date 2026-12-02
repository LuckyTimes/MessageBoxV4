import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { DialogSessionsFacade } from '../../dist/modules/messaging/index.js';
export const sessionImmutableCommand = z.strictObject({
  type: z.literal('session-immutable'),
  cookie: z.string(),
  csrf: z.string(),
  subjectId: z.uuid(),
  clientKey: z.string(),
});
export async function runSessionImmutable(app, input, emit) {
  const headers = {
    cookie: input.cookie,
    authorization: undefined,
    origin: 'https://user-policy.example.invalid',
    csrfToken: input.csrf,
  };
  const command = {
    subjectId: input.subjectId,
    action: 'start',
    idempotencyKey: input.clientKey,
    expectedVersion: 0,
    expectedGeneration: 7,
  };
  const pending = app.get(DialogSessionsFacade).execute(headers, command);
  headers.cookie = '';
  headers.csrfToken = '';
  headers.origin = 'https://changed.example.invalid';
  command.subjectId = randomUUID();
  command.idempotencyKey = 'changed-key';
  command.action = 'close';
  command.expectedVersion = 999;
  const result = await pending;
  emit({ type: 'immutable', status: 'found', count: result.current.subject_version });
}
