import {
  MessageBoxProviderAccountCatalogResponse,
  MessageBoxAccountGroupPolicyResponse,
  MessageBoxDeleteGroupRequest,
  MessageBoxUpdateUserGroupsRequest,
  MessageBoxUpdateUserSendPolicyRequest,
  MessageBoxUpdateAccountGroupsRequest,
  MessageBoxUserGroupPolicyResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { followsIdCursor, requestJson, requestEmpty, type Credentials } from '#shared/api';
import type { AdminAccess } from '../model/types';
export function adminCredentials({ scope, csrfToken }: AdminAccess): Credentials {
  return scope.cabinet?.credentials() ?? { mode: 'local', csrf: csrfToken };
}
export type AccessCommand =
  | {
      readonly kind: 'delete-group';
      readonly groupId: string;
      readonly input: MessageBoxDeleteGroupRequest;
    }
  | {
      readonly kind: 'user-groups';
      readonly userId: string;
      readonly input: MessageBoxUpdateUserGroupsRequest;
    }
  | {
      readonly kind: 'user-policy';
      readonly userId: string;
      readonly input: MessageBoxUpdateUserSendPolicyRequest;
    }
  | {
      readonly kind: 'account-groups';
      readonly accountId: string;
      readonly input: MessageBoxUpdateAccountGroupsRequest;
    };
export function copyAccessCommand(command: AccessCommand): AccessCommand {
  switch (command.kind) {
    case 'delete-group':
      return {
        ...command,
        groupId: MessageBoxUuid.parse(command.groupId),
        input: MessageBoxDeleteGroupRequest.parse(command.input),
      };
    case 'user-groups':
      return {
        ...command,
        userId: MessageBoxUuid.parse(command.userId),
        input: MessageBoxUpdateUserGroupsRequest.parse(command.input),
      };
    case 'user-policy':
      return {
        ...command,
        userId: MessageBoxUuid.parse(command.userId),
        input: MessageBoxUpdateUserSendPolicyRequest.parse(command.input),
      };
    case 'account-groups':
      return {
        ...command,
        accountId: MessageBoxUuid.parse(command.accountId),
        input: MessageBoxUpdateAccountGroupsRequest.parse(command.input),
      };
  }
}
function accountPolicy(id: string) {
  return MessageBoxAccountGroupPolicyResponse.refine(
    ({ accountId }) => accountId === id.toLowerCase(),
  );
}

export async function writeAccess(access: AdminAccess, command: AccessCommand): Promise<void> {
  const options = {
    scope: access.scope,
    credentials: adminCredentials(access),
    body: command.input,
  };
  switch (command.kind) {
    case 'delete-group':
      return requestEmpty({
        ...options,
        method: 'DELETE',
        endpoint: '/v1/groups/' + command.groupId,
      });
    case 'user-groups':
    case 'user-policy':
      await requestJson({
        ...options,
        method: 'PUT',
        endpoint:
          '/v1/memberships/' +
          command.userId +
          (command.kind === 'user-groups' ? '/groups' : '/send-policy'),
        schema: MessageBoxUserGroupPolicyResponse.refine(
          ({ userId }) => userId === command.userId.toLowerCase(),
        ),
      });
      return;
    case 'account-groups':
      await requestJson({
        ...options,
        method: 'PUT',
        endpoint: '/v1/accounts/' + command.accountId + '/groups',
        schema: accountPolicy(command.accountId),
      });
  }
}
export function readAccountCatalog(
  access: AdminAccess,
  after: string | null,
  signal: AbortSignal,
): Promise<MessageBoxProviderAccountCatalogResponse> {
  const query = new URLSearchParams({ limit: '100' });
  if (after) query.set('after', MessageBoxUuid.parse(after));
  return requestJson({
    endpoint: '/v1/provider-accounts?' + query.toString(),
    scope: access.scope,
    credentials: adminCredentials(access),
    signal,
    schema: MessageBoxProviderAccountCatalogResponse.refine(({ accounts }) =>
      followsIdCursor(accounts, after),
    ),
  });
}
export function readAccountGroups(
  access: AdminAccess,
  id: string,
  signal: AbortSignal,
): Promise<MessageBoxAccountGroupPolicyResponse> {
  return requestJson({
    endpoint: '/v1/accounts/' + MessageBoxUuid.parse(id) + '/group-policy',
    scope: access.scope,
    credentials: adminCredentials(access),
    signal,
    schema: accountPolicy(id),
  });
}
