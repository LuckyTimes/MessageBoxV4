import { z } from 'zod';
import { MessageBoxUuid } from './ids.js';
import { MessageBoxWorkspaceDisplayName } from './workspace-lifecycle.js';

export const MessageBoxProvisionWorkspaceRequest = z.strictObject({
  intentKey: z
    .string()
    .min(1)
    .max(128)
    .refine((value) => value.isWellFormed()),
  workspaceName: MessageBoxWorkspaceDisplayName,
  ownerEmail: z.string(),
  ownerName: z.string(),
  password: z.string(),
});
export type MessageBoxProvisionWorkspaceRequest = z.infer<
  typeof MessageBoxProvisionWorkspaceRequest
>;

export const MessageBoxProvisionWorkspaceResponse = z.strictObject({
  operationId: MessageBoxUuid,
  tenantId: MessageBoxUuid,
  ownerId: MessageBoxUuid,
  state: z.literal('active'),
});
export type MessageBoxProvisionWorkspaceResponse = z.infer<
  typeof MessageBoxProvisionWorkspaceResponse
>;
