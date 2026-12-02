import {
  MessageBoxProvisionWorkspaceRequest,
  MessageBoxProvisionWorkspaceResponse,
  MessageBoxWorkspaceLifecycleResponse,
  MessageBoxChangeWorkspaceLifecycleRequest,
  MessageBoxChangeWorkspaceLifecycleResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { requestJson, type AccessScope } from '#shared/api';

export interface PlatformAccess {
  readonly scope: AccessScope;
  readonly csrf: string;
}
export function provisionWorkspace(
  access: PlatformAccess,
  input: MessageBoxProvisionWorkspaceRequest,
): Promise<MessageBoxProvisionWorkspaceResponse> {
  return requestJson({
    endpoint: '/v1/platform/workspaces',
    method: 'POST',
    scope: access.scope,
    credentials: { mode: 'local', csrf: access.csrf },
    body: MessageBoxProvisionWorkspaceRequest.parse(input),
    schema: MessageBoxProvisionWorkspaceResponse,
  });
}
export function readWorkspace(
  access: PlatformAccess,
  id: string,
): Promise<MessageBoxWorkspaceLifecycleResponse> {
  return requestJson({
    endpoint: '/v1/platform/workspaces/' + MessageBoxUuid.parse(id) + '/lifecycle',
    scope: access.scope,
    credentials: { mode: 'local' },
    schema: MessageBoxWorkspaceLifecycleResponse,
  });
}
export function changeWorkspace(
  access: PlatformAccess,
  id: string,
  input: MessageBoxChangeWorkspaceLifecycleRequest,
): Promise<MessageBoxChangeWorkspaceLifecycleResponse> {
  return requestJson({
    endpoint: '/v1/platform/workspaces/' + MessageBoxUuid.parse(id) + '/lifecycle',
    method: 'PATCH',
    scope: access.scope,
    credentials: { mode: 'local', csrf: access.csrf },
    body: MessageBoxChangeWorkspaceLifecycleRequest.parse(input),
    schema: MessageBoxChangeWorkspaceLifecycleResponse,
  });
}
