import { adminReadHeaders } from '../application/cabinet-credentials.js';
import type { IncomingMessage } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Header,
  HttpCode,
  Inject,
  InternalServerErrorException,
  Param,
  Req,
} from '@nestjs/common';
import { MessageBoxDeleteGroupRequest, MessageBoxUuid } from '@app/contracts';
import { readHttpCorrelation } from '#platform/http/errors';
import { DeleteGroupUseCase } from '../application/delete-group.use-case.js';
@Controller({ path: 'groups', version: '1' })
export class DeleteGroupController {
  constructor(@Inject(DeleteGroupUseCase) private readonly groups: DeleteGroupUseCase) {}
  @Delete(':groupId')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async delete(
    @Req() request: IncomingMessage,
    @Param('groupId') id: unknown,
    @Body() body: unknown,
  ): Promise<void> {
    const target = MessageBoxUuid.safeParse(id),
      input = MessageBoxDeleteGroupRequest.safeParse(body);
    if (!target.success || !input.success) throw new BadRequestException();
    const correlationId = readHttpCorrelation(request);
    if (!correlationId) throw new InternalServerErrorException();
    await this.groups.execute(
      {
        ...adminReadHeaders(request),
        origin: request.headers.origin,
        csrfToken: request.headers['x-csrf-token'],
      },
      { id: target.data.toLowerCase(), expectedVersion: input.data.expectedVersion },
      correlationId,
    );
  }
}
