import { z } from 'zod';
import { MessageBoxUuid, MessageBoxMembershipConfigVersion } from './ids.js';
import { MessageBoxUserSendPolicy } from './groups-policy.js';

const canonicalUuid = MessageBoxUuid.transform((id) => id.toLowerCase());
const membershipRole = z.enum(['manager', 'supervisor', 'tenant_admin']);
const groupIds = z.array(canonicalUuid).refine((ids) => new Set(ids).size === ids.length);
export const MessageBoxCreateMembershipRequest = z.strictObject({
  email: z.string(),
  name: z.string(),
  role: membershipRole,
  password: z.string(),
  groupIds,
  policy: MessageBoxUserSendPolicy.default({ mode: 'inherit' }),
});
export type MessageBoxCreateMembershipRequest = z.infer<typeof MessageBoxCreateMembershipRequest>;
export const MessageBoxUpdateMembershipRequest = z.strictObject({
  expectedConfigVersion: MessageBoxMembershipConfigVersion,
  name: z.string().optional(),
  role: membershipRole.optional(),
  enabled: z.boolean().optional(),
  password: z.string().nullable().optional(),
});
export type MessageBoxUpdateMembershipRequest = z.infer<typeof MessageBoxUpdateMembershipRequest>;
export const MessageBoxMembershipResponse = z.strictObject({
  id: canonicalUuid,
  email: z.string(),
  name: z.string(),
  role: membershipRole,
  enabled: z.boolean(),
  hasOwnerGrant: z.boolean(),
  configVersion: MessageBoxMembershipConfigVersion,
});
export type MessageBoxMembershipResponse = z.infer<typeof MessageBoxMembershipResponse>;

export const MessageBoxMembershipDirectoryQuery = z.strictObject({
  afterUserId: canonicalUuid.optional(),
  limit: z
    .string()
    .regex(/^[1-9][0-9]*$/)
    .transform(Number)
    .pipe(z.number().int().max(100))
    .default(50),
});
export type MessageBoxMembershipDirectoryQuery = z.infer<typeof MessageBoxMembershipDirectoryQuery>;
export const MessageBoxMembershipDirectoryEntry = z.strictObject({
  id: canonicalUuid,
  email: z.string(),
  name: z.string(),
  role: membershipRole,
  enabled: z.boolean(),
  hasOwnerGrant: z.boolean(),
  configVersion: MessageBoxMembershipConfigVersion,
});
export type MessageBoxMembershipDirectoryEntry = z.infer<typeof MessageBoxMembershipDirectoryEntry>;
export const MessageBoxMembershipDirectoryResponse = z.strictObject({
  items: z.array(MessageBoxMembershipDirectoryEntry).max(100),
  nextAfterUserId: canonicalUuid.nullable(),
});
export type MessageBoxMembershipDirectoryResponse = z.infer<
  typeof MessageBoxMembershipDirectoryResponse
>;
