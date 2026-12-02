import { Body, Controller, Headers, Post } from '@nestjs/common';
import type { MessageBoxProvisionWorkspaceResponse } from '@app/contracts';
import { ProvisionWorkspaceUseCase } from '../application/provision-workspace.use-case.js';

@Controller({ path: 'platform/workspaces', version: '1' })
export class PlatformProvisioningController {
  constructor(private readonly provision: ProvisionWorkspaceUseCase) {}

  @Post()
  create(
    @Body() body: unknown,
    @Headers() headers: Record<string, unknown>,
  ): Promise<MessageBoxProvisionWorkspaceResponse> {
    return this.provision.execute(
      {
        cookie: headers['cookie'],
        authorization: headers['authorization'],
        origin: headers['origin'],
        csrfToken: headers['x-csrf-token'],
      },
      body,
    );
  }
}
