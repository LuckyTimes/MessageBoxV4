import { z } from 'zod';
import { MessageBoxUuid, MessageBoxConfigVersion } from './ids.js';
import {
  MessageBoxMembershipDirectoryQuery,
  MessageBoxMembershipDirectoryEntry,
} from './memberships.js';
import { MessageBoxGroupResponse, MessageBoxUserSendPolicy } from './groups-policy.js';

export const MessageBoxTenantAuditQuery = z.strictObject({
  limit: z
    .string()
    .regex(/^[1-9][0-9]*$/)
    .transform(Number)
    .pipe(z.int().min(1).max(50))
    .default(50),
  cursor: z.string().min(1).max(2048).optional(),
});
export type MessageBoxTenantAuditQuery = z.infer<typeof MessageBoxTenantAuditQuery>;
export const MessageBoxTenantAuditEvent = z.strictObject({
  schemaVersion: z.literal(1),
  id: MessageBoxUuid,
  actorId: MessageBoxUuid.nullable(),
  entityId: MessageBoxUuid.nullable(),
  correlationId: MessageBoxUuid,
  occurredAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/),
  action: z.enum([
    'integration.create',
    'integration.update',
    'integration.rotate',
    'integration.delete',
    'mapping.update',
    'mapping.delete',
    'embed.open',
    'embed.enter',
    'embed.leave',
    'workspace.provision',
    'workspace.suspend',
    'workspace.resume',
    'owner.change',
    'admin.change',
    'sso.success',
    'sso.failure',
    'sso.revoke',
    'provider_read.boundary_block',
    'provider_read.boundary_reopen',
  ]),
  level: z.enum(['info', 'warning', 'error']),
  outcome: z.enum(['completed', 'denied', 'failed', 'staged']),
  reason: z.enum([
    'none',
    'access_denied',
    'authentication_required',
    'dependency_unavailable',
    'internal_error',
  ]),
});
export type MessageBoxTenantAuditEvent = z.infer<typeof MessageBoxTenantAuditEvent>;
export const MessageBoxTenantAuditResponse = z.strictObject({
  items: z.array(MessageBoxTenantAuditEvent).max(50),
  nextCursor: z.string().min(1).max(2048).nullable(),
});
export type MessageBoxTenantAuditResponse = z.infer<typeof MessageBoxTenantAuditResponse>;

// Stored configuration only: selected account IDs are not availability or send grants.
export const MessageBoxTenantAdminOverviewQuery = MessageBoxMembershipDirectoryQuery;
export type MessageBoxTenantAdminOverviewQuery = z.infer<typeof MessageBoxTenantAdminOverviewQuery>;
export const MessageBoxTenantAdminOverviewEntry = MessageBoxMembershipDirectoryEntry.extend({
  groupIds: z.array(MessageBoxUuid),
  policy: MessageBoxUserSendPolicy,
  accessConfigVersion: MessageBoxConfigVersion.min(1),
  accessRevision: MessageBoxConfigVersion.min(1),
});
export type MessageBoxTenantAdminOverviewEntry = z.infer<typeof MessageBoxTenantAdminOverviewEntry>;
export const MessageBoxTenantAdminOverviewResponse = z.strictObject({
  items: z.array(MessageBoxTenantAdminOverviewEntry).max(100),
  nextAfterUserId: MessageBoxUuid.nullable(),
  groups: z.array(MessageBoxGroupResponse),
});
export type MessageBoxTenantAdminOverviewResponse = z.infer<
  typeof MessageBoxTenantAdminOverviewResponse
>;
