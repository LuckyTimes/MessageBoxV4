import { z } from 'zod';
import { MessageBoxMembershipResponse } from './memberships.js';

const userId = MessageBoxMembershipResponse.shape.id;
const configVersion = MessageBoxMembershipResponse.shape.configVersion;

export const MessageBoxCurrentRevocationQuery = z.strictObject({});
export type MessageBoxCurrentRevocationQuery = z.infer<typeof MessageBoxCurrentRevocationQuery>;

export const MessageBoxCurrentRevocationResponse = z.strictObject({ userId, configVersion });
export type MessageBoxCurrentRevocationResponse = z.infer<
  typeof MessageBoxCurrentRevocationResponse
>;

export const MessageBoxRevokeAccessRequest = z.strictObject({
  userId,
  expectedConfigVersion: configVersion,
});
export type MessageBoxRevokeAccessRequest = z.infer<typeof MessageBoxRevokeAccessRequest>;

export const MessageBoxRevocationResponse = z.strictObject({
  state: z.literal('revoked'),
  userId,
  configVersion,
});
export type MessageBoxRevocationResponse = z.infer<typeof MessageBoxRevocationResponse>;
