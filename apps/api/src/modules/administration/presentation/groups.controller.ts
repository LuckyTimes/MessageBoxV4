import { adminReadHeaders } from '../application/tenant-admin-overview.use-case.js';
import type { IncomingMessage } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Inject,
  InternalServerErrorException,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  MessageBoxCreateGroupRequest,
  MessageBoxRenameGroupRequest,
  MessageBoxGroupResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { readHttpCorrelation } from '#platform/http/errors';
import { GroupsHttpUseCase } from '../application/groups-http.use-case.js';

@Controller({ path: 'groups', version: '1' })
export class GroupsController {
  constructor(@Inject(GroupsHttpUseCase) private readonly groups: GroupsHttpUseCase) {}
  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Req() request: IncomingMessage): Promise<readonly MessageBoxGroupResponse[]> {
    const result = await this.groups.execute(
      headers(request),
      { operation: 'group_list' },
      correlation(request),
    );
    if (result.operation !== 'group_list') throw new InternalServerErrorException();
    return result.groups.map((group) => MessageBoxGroupResponse.parse(group));
  }
  @Post()
  @Header('Cache-Control', 'no-store')
  async create(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
  ): Promise<MessageBoxGroupResponse> {
    const parsed = MessageBoxCreateGroupRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const result = await this.groups.execute(
      headers(request),
      { operation: 'group_create', ...parsed.data },
      correlation(request),
    );
    if (result.operation !== 'group_create') throw new InternalServerErrorException();
    return MessageBoxGroupResponse.parse(result.group);
  }
  @Patch(':groupId')
  @Header('Cache-Control', 'no-store')
  async rename(
    @Req() request: IncomingMessage,
    @Param('groupId') id: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxGroupResponse> {
    const parsed = MessageBoxRenameGroupRequest.safeParse(body);
    const target = MessageBoxUuid.safeParse(id);
    if (!parsed.success || !target.success) throw new BadRequestException();
    const result = await this.groups.execute(
      headers(request),
      { operation: 'group_rename', id: target.data.toLowerCase(), ...parsed.data },
      correlation(request),
    );
    if (result.operation !== 'group_rename') throw new InternalServerErrorException();
    return MessageBoxGroupResponse.parse(result.group);
  }
}
function headers(request: IncomingMessage) {
  return {
    ...adminReadHeaders(request),
    origin: request.headers.origin,
    csrfToken: request.headers['x-csrf-token'],
  };
}
function correlation(request: IncomingMessage): string {
  const id = readHttpCorrelation(request);
  if (!id) throw new InternalServerErrorException();
  return id;
}
