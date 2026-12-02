import { z } from 'zod';

const revision = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const base = { expectedRevision: revision };
export const ProviderAuthParams = z.strictObject({ accountId: z.uuid() });
export const StartProviderAuthRequest = z.strictObject(base);
export const RefreshProviderAuthRequest = z.strictObject(base);
export const RecoverProviderAuthRequest = z.strictObject(base);
export const SubmitProviderAuthCodeRequest = z.strictObject({
  ...base,
  attemptId: z.uuid(),
  code: z.string().min(1),
});
export const SubmitProviderAuthPasswordRequest = z.strictObject({
  ...base,
  attemptId: z.uuid(),
  password: z.string().min(1),
});
export const SetProviderAuthCredentialsRequest = z.strictObject({
  ...base,
  appId: z.int().positive(),
  appHash: z.string().min(1),
});
export const ProviderAuthStateResponse = z.strictObject({
  accountId: z.uuid(),
  attemptId: z.uuid().nullable(),
  generation: revision,
  revision,
  phase: z.enum([
    'idle',
    'credentials_required',
    'waiting_qr',
    'waiting_code',
    'waiting_password',
    'confirming',
    'expired',
    'connected',
    'error',
    'uncertain',
  ]),
  expiresAt: z.iso.datetime().nullable(),
  firstConnectedAt: z.iso.datetime().nullable(),
  credentialsConfigured: z.boolean(),
  error: z.enum(['provider_unavailable', 'store_unavailable', 'outcome_unknown']).nullable(),
});
export type ProviderAuthStateResponse = z.infer<typeof ProviderAuthStateResponse>;
export const ProviderAuthActionResponse = z.strictObject({
  state: ProviderAuthStateResponse,
  qr: z.string().min(1).optional(),
});
export type ProviderAuthActionResponse = z.infer<typeof ProviderAuthActionResponse>;
