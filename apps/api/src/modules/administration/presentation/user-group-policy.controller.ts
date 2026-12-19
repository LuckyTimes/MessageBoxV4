import { adminReadHeaders } from '../application/cabinet-credentials.js';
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
  Put,
  Req,
} from '@nestjs/common';
import {
  MessageBoxUpdateUserGroupsRequest,
  MessageBoxUpdateUserSendPolicyRequest,
  MessageBoxUserGroupPolicyResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { readHttpCorrelation } from '#platform/http/errors';
import {
  UserGroupPolicyHttpUseCase,
  UserGroupPolicyQuery,
} from '../application/manage-user-group-policy.use-case.js';

@Controller({ path: 'memberships', version: '1' })
export class UserGroupPolicyController {
  constructor(
    @Inject(UserGroupPolicyQuery) private readonly query: UserGroupPolicyQuery,
    @Inject(UserGroupPolicyHttpUseCase) private readonly mutation: UserGroupPolicyHttpUseCase,
  ) {}

  @Get(':userId/group-policy')
  @Header('Cache-Control', 'no-store')
  async read(
    @Req() request: IncomingMessage,
    @Param('userId') userId: unknown,
  ): Promise<MessageBoxUserGroupPolicyResponse> {
    return MessageBoxUserGroupPolicyResponse.parse(
      await this.query.execute(headers(request), target(userId)),
    );
  }

  @Put(':userId/groups')
  @Header('Cache-Control', 'no-store')
  async groups(
    @Req() request: IncomingMessage,
    @Param('userId') userId: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxUserGroupPolicyResponse> {
    const parsed = MessageBoxUpdateUserGroupsRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const result = await this.mutation.execute(
      headers(request),
      {
        kind: 'groups',
        userId: target(userId),
        ...parsed.data,
      },
      correlation(request),
    );
    return MessageBoxUserGroupPolicyResponse.parse(result);
  }

  @Put(':userId/send-policy')
  @Header('Cache-Control', 'no-store')
  async policy(
    @Req() request: IncomingMessage,
    @Param('userId') userId: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxUserGroupPolicyResponse> {
    const parsed = MessageBoxUpdateUserSendPolicyRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const result = await this.mutation.execute(
      headers(request),
      {
        kind: 'policy',
        userId: target(userId),
        ...parsed.data,
      },
      correlation(request),
    );
    return MessageBoxUserGroupPolicyResponse.parse(result);
  }
}
function target(value: unknown): string {
  const parsed = MessageBoxUuid.safeParse(value);
  if (!parsed.success) throw new BadRequestException();
  return parsed.data.toLowerCase();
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
