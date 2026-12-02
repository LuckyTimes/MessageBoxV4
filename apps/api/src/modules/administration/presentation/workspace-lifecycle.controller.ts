import { Body, Controller, Get, Headers, Param, Patch } from '@nestjs/common';
import {
  MessageBoxWorkspaceLifecycleResponse,
  MessageBoxChangeWorkspaceLifecycleResponse,
} from '@app/contracts';
import type { PlatformAuthHeaders } from '#modules/identity';
import { ManageWorkspaceLifecycleUseCase } from '../application/manage-workspace-lifecycle.use-case.js';

@Controller({ path: 'platform/workspaces/:workspaceId/lifecycle', version: '1' })
export class WorkspaceLifecycleController {
  constructor(private readonly lifecycle: ManageWorkspaceLifecycleUseCase) {}

  @Get()
  async read(
    @Param('workspaceId') workspaceId: string,
    @Headers() headers: Record<string, unknown>,
  ): Promise<MessageBoxWorkspaceLifecycleResponse> {
    return MessageBoxWorkspaceLifecycleResponse.parse(
      await this.lifecycle.execute({ method: 'read', workspaceId, headers: authHeaders(headers) }),
    );
  }

  @Patch()
  async change(
    @Param('workspaceId') workspaceId: string,
    @Headers() headers: Record<string, unknown>,
    @Body() body: unknown,
  ): Promise<MessageBoxChangeWorkspaceLifecycleResponse> {
    return MessageBoxChangeWorkspaceLifecycleResponse.parse(
      await this.lifecycle.execute({
        method: 'change',
        workspaceId,
        body,
        headers: authHeaders(headers),
      }),
    );
  }
}
function authHeaders(headers: Record<string, unknown>): PlatformAuthHeaders {
  return {
    cookie: headers['cookie'],
    authorization: headers['authorization'],
    origin: headers['origin'],
    csrfToken: headers['x-csrf-token'],
  };
}
