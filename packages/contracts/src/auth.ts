import { z } from 'zod';

import { AccountResponse, LoginEmail, LoginPassword, NewPassword } from './accounts.js';

export const CreateSessionRequest = z.strictObject({
  email: LoginEmail,
  password: LoginPassword,
});
export type CreateSessionRequest = z.infer<typeof CreateSessionRequest>;

export const SessionResponse = z.strictObject({
  account: AccountResponse,
  expiresAt: z.iso.datetime(),
});
export type SessionResponse = z.infer<typeof SessionResponse>;

export const ChangePasswordRequest = z.strictObject({
  currentPassword: LoginPassword,
  newPassword: NewPassword,
});
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequest>;
