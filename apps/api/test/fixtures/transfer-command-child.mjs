import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import {
  DialogTransferFacade,
  ConfirmChannelConsentFacade,
} from '../../dist/modules/messaging/index.js';
export const transferControlCommand = z.strictObject({
  type: z.literal('transfer-control'),
  cookie: z.string(),
  csrf: z.string(),
  input: z.strictObject({
    operation: z.enum(['transfer', 'consent']),
    command: z.record(z.string(), z.unknown()),
  }),
});
export async function runTransferControl(app, input, emit) {
  const headers = {
    cookie: input.cookie,
    authorization: undefined,
    origin: 'https://user-policy.example.invalid',
    csrfToken: input.csrf,
  };
  const command = { ...input.input.command };
  const token =
    input.input.operation === 'transfer' ? DialogTransferFacade : ConfirmChannelConsentFacade;
  const pending = app.get(token).execute(headers, command);
  headers.cookie = '';
  headers.csrfToken = '';
  headers.origin = 'https://changed.example.invalid';
  headers.authorization = 'Bearer changed';
  for (const key of Object.keys(command)) command[key] = randomUUID();
  const result = await pending;
  emit({
    type: 'transfer_control',
    status: 'found',
    count: result.status === 'access_revoked' ? 0 : 1,
  });
}
