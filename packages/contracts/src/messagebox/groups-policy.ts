import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxConfigVersion,
  MessageBoxMembershipConfigVersion,
} from './ids.js';

const canonicalUuid = MessageBoxUuid.transform((id) => id.toLowerCase());
const configVersion = MessageBoxConfigVersion.min(1);
const uniqueIds = z.array(canonicalUuid).refine((ids) => new Set(ids).size === ids.length, {
  message: 'Identifiers must be unique',
});

export const MessageBoxGroupResponse = z.strictObject({
  id: canonicalUuid,
  name: z.string().min(1),
  configVersion,
});
export type MessageBoxGroupResponse = z.infer<typeof MessageBoxGroupResponse>;

export const MessageBoxCreateGroupRequest = z.strictObject({ name: z.string().min(1) });
export type MessageBoxCreateGroupRequest = z.infer<typeof MessageBoxCreateGroupRequest>;

export const MessageBoxRenameGroupRequest = z.strictObject({
  name: z.string().min(1),
  expectedVersion: configVersion,
});
export type MessageBoxRenameGroupRequest = z.infer<typeof MessageBoxRenameGroupRequest>;

export const MessageBoxReplaceUserGroupsRequest = z.strictObject({
  groupIds: uniqueIds,
  expectedVersion: configVersion,
});
export type MessageBoxReplaceUserGroupsRequest = z.infer<typeof MessageBoxReplaceUserGroupsRequest>;

export const MessageBoxUserSendPolicy = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('inherit') }),
  z.strictObject({ mode: z.literal('selected'), accountIds: uniqueIds }),
]);
export type MessageBoxUserSendPolicy = z.infer<typeof MessageBoxUserSendPolicy>;

export const MessageBoxSetUserSendPolicyRequest = z.strictObject({
  expectedVersion: configVersion,
  policy: MessageBoxUserSendPolicy,
});
export type MessageBoxSetUserSendPolicyRequest = z.infer<typeof MessageBoxSetUserSendPolicyRequest>;

export const MessageBoxUpdateUserGroupsRequest = z.strictObject({
  expectedIdentityConfigVersion: MessageBoxMembershipConfigVersion,
  expectedAccessConfigVersion: configVersion,
  groupIds: uniqueIds,
});
export type MessageBoxUpdateUserGroupsRequest = z.infer<typeof MessageBoxUpdateUserGroupsRequest>;

export const MessageBoxUpdateUserSendPolicyRequest = z.strictObject({
  expectedIdentityConfigVersion: MessageBoxMembershipConfigVersion,
  expectedAccessConfigVersion: configVersion,
  policy: MessageBoxUserSendPolicy,
});
export type MessageBoxUpdateUserSendPolicyRequest = z.infer<
  typeof MessageBoxUpdateUserSendPolicyRequest
>;

export const MessageBoxUserGroupPolicyResponse = z.strictObject({
  userId: canonicalUuid,
  identityConfigVersion: MessageBoxMembershipConfigVersion,
  accessConfigVersion: configVersion,
  accessRevision: configVersion,
  groupIds: uniqueIds,
  policy: MessageBoxUserSendPolicy,
});
export type MessageBoxUserGroupPolicyResponse = z.infer<typeof MessageBoxUserGroupPolicyResponse>;

export const MessageBoxUpdateAccountGroupsRequest = z.strictObject({
  expectedAccessConfigVersion: configVersion,
  groupIds: uniqueIds,
});
export type MessageBoxUpdateAccountGroupsRequest = z.infer<
  typeof MessageBoxUpdateAccountGroupsRequest
>;

export const MessageBoxAccountGroupPolicyResponse = z.strictObject({
  accountId: canonicalUuid,
  accessConfigVersion: configVersion,
  accessRevision: configVersion,
  groupIds: uniqueIds,
});
export type MessageBoxAccountGroupPolicyResponse = z.infer<
  typeof MessageBoxAccountGroupPolicyResponse
>;

export const MessageBoxDeleteGroupRequest = z.strictObject({ expectedVersion: configVersion });
export type MessageBoxDeleteGroupRequest = z.infer<typeof MessageBoxDeleteGroupRequest>;
