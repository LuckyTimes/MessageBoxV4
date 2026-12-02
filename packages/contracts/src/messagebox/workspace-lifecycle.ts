import { z } from 'zod';
import { MessageBoxUuid, MessageBoxTimestamp } from './ids.js';

const canonicalUuid = MessageBoxUuid.transform((id) => id.toLowerCase());
const lifecycleRevision = z.int().min(1);

export const MessageBoxWorkspaceDisplayName = z
  .string()
  .refine(
    (value) =>
      value.isWellFormed() &&
      Array.from(value).length >= 1 &&
      Array.from(value).length <= 200 &&
      value.trim().length > 0 &&
      !/\p{Cc}/u.test(value),
    { message: 'Workspace name must contain 1 to 200 code points and no control characters' },
  );
export type MessageBoxWorkspaceDisplayName = z.infer<typeof MessageBoxWorkspaceDisplayName>;

export const MessageBoxWorkspaceLifecycleParams = z.strictObject({
  workspaceId: canonicalUuid,
});
export type MessageBoxWorkspaceLifecycleParams = z.infer<typeof MessageBoxWorkspaceLifecycleParams>;

export const MessageBoxChangeWorkspaceLifecycleRequest = z.strictObject({
  targetState: z.enum(['active', 'suspended']),
  expectedLifecycleRevision: lifecycleRevision,
});
export type MessageBoxChangeWorkspaceLifecycleRequest = z.infer<
  typeof MessageBoxChangeWorkspaceLifecycleRequest
>;

export const MessageBoxWorkspaceLifecycleResponse = z.strictObject({
  id: canonicalUuid,
  displayName: MessageBoxWorkspaceDisplayName.nullable(),
  state: z.enum(['provisioning', 'active', 'suspended']),
  lifecycleRevision,
  createdAt: MessageBoxTimestamp,
  updatedAt: MessageBoxTimestamp,
});
export type MessageBoxWorkspaceLifecycleResponse = z.infer<
  typeof MessageBoxWorkspaceLifecycleResponse
>;

export const MessageBoxChangeWorkspaceLifecycleResponse = z.strictObject({
  workspace: MessageBoxWorkspaceLifecycleResponse,
  changed: z.boolean(),
});
export type MessageBoxChangeWorkspaceLifecycleResponse = z.infer<
  typeof MessageBoxChangeWorkspaceLifecycleResponse
>;
