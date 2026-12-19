import { adminCredentials, copyAccessCommand, writeAccess } from './access-requests';
import {
  MessageBoxTenantAdminOverviewResponse,
  MessageBoxTenantAuditResponse,
  MessageBoxMembershipResponse,
  MessageBoxGroupResponse,
  MessageBoxCreateMembershipRequest,
  MessageBoxUpdateMembershipRequest,
  MessageBoxCreateGroupRequest,
  MessageBoxRenameGroupRequest,
  MessageBoxUuid,
} from '@app/contracts';
import { followsIdCursor, requestJson } from '#shared/api';
import type { AdminAccess, AdminCommand, AdminOverview, AdminAudit } from '../model/types';

export function readOverview(
  access: AdminAccess,
  after: string | null,
  signal: AbortSignal,
): Promise<AdminOverview> {
  const query = new URLSearchParams({ limit: '50' });
  if (after) query.set('afterUserId', MessageBoxUuid.parse(after));
  return requestJson({
    endpoint: '/v1/tenant-admin/overview?' + query.toString(),
    scope: access.scope,
    credentials: adminCredentials(access),
    signal,
    schema: MessageBoxTenantAdminOverviewResponse.refine(
      ({ items, nextAfterUserId }) =>
        followsIdCursor(items, after) &&
        (nextAfterUserId === null || nextAfterUserId.toLowerCase() === items.at(-1)?.id),
    ),
  });
}
export function readAudit(
  access: AdminAccess,
  cursor: string | null,
  signal: AbortSignal,
): Promise<AdminAudit> {
  const query = new URLSearchParams({ limit: '25' });
  if (cursor) query.set('cursor', cursor);
  return requestJson({
    endpoint: '/v1/tenant-admin/events?' + query.toString(),
    scope: access.scope,
    credentials: adminCredentials(access),
    signal,
    schema: MessageBoxTenantAuditResponse.refine(
      ({ items, nextCursor }) => nextCursor === null || (items.length > 0 && nextCursor !== cursor),
    ),
  });
}
export function copyCommand(command: AdminCommand): AdminCommand {
  switch (command.kind) {
    case 'delete-group':
    case 'user-groups':
    case 'user-policy':
    case 'account-groups':
      return copyAccessCommand(command);
    case 'create-member':
      return { kind: command.kind, input: MessageBoxCreateMembershipRequest.parse(command.input) };
    case 'update-member':
      return {
        kind: command.kind,
        userId: MessageBoxUuid.parse(command.userId),
        input: MessageBoxUpdateMembershipRequest.parse(command.input),
      };
    case 'create-group':
      return { kind: command.kind, input: MessageBoxCreateGroupRequest.parse(command.input) };
    case 'rename-group':
      return {
        kind: command.kind,
        groupId: MessageBoxUuid.parse(command.groupId),
        input: MessageBoxRenameGroupRequest.parse(command.input),
      };
  }
}
export async function writeAdmin(access: AdminAccess, command: AdminCommand): Promise<void> {
  const options = {
    scope: access.scope,
    credentials: adminCredentials(access),
    body: command.input,
  };
  switch (command.kind) {
    case 'delete-group':
    case 'user-groups':
    case 'user-policy':
    case 'account-groups':
      return writeAccess(access, command);
    case 'create-member':
      await requestJson({
        ...options,
        endpoint: '/v1/memberships',
        method: 'POST',
        schema: MessageBoxMembershipResponse,
      });
      return;
    case 'update-member':
      await requestJson({
        ...options,
        endpoint: '/v1/memberships/' + command.userId,
        method: 'PATCH',
        schema: MessageBoxMembershipResponse.refine(
          ({ id }) => id === command.userId.toLowerCase(),
        ),
      });
      return;
    case 'create-group':
      await requestJson({
        ...options,
        endpoint: '/v1/groups',
        method: 'POST',
        schema: MessageBoxGroupResponse,
      });
      return;
    case 'rename-group':
      await requestJson({
        ...options,
        endpoint: '/v1/groups/' + command.groupId,
        method: 'PATCH',
        schema: MessageBoxGroupResponse.refine(({ id }) => id === command.groupId.toLowerCase()),
      });
  }
}
