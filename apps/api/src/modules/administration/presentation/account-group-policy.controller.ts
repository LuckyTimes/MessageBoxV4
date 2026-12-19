import { adminReadHeaders } from '../application/cabinet-credentials.js';
import type { IncomingMessage } from 'node:http';
import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Inject,
  InternalServerErrorException,
  Param,
  Body,
  Put,
  Req,
} from '@nestjs/common';
import {
  MessageBoxUuid,
  MessageBoxUpdateAccountGroupsRequest,
  MessageBoxAccountGroupPolicyResponse,
} from '@app/contracts';
import type { LocalMutationHeaders } from '#modules/identity';
import { readHttpCorrelation } from '#platform/http/errors';
import {
  AccountGroupPolicyQuery,
  AccountGroupPolicyHttpUseCase,
} from '../application/manage-account-groups.use-case.js';

@Controller({ path: 'accounts', version: '1' })
export class AccountGroupPolicyController {
  constructor(
    @Inject(AccountGroupPolicyQuery) private readonly query: AccountGroupPolicyQuery,
    @Inject(AccountGroupPolicyHttpUseCase) private readonly mutation: AccountGroupPolicyHttpUseCase,
  ) {}
  @Get(':accountId/group-policy')
  @Header('Cache-Control', 'no-store')
  async read(
    @Req() request: IncomingMessage,
    @Param('accountId') id: unknown,
  ): Promise<MessageBoxAccountGroupPolicyResponse> {
    return MessageBoxAccountGroupPolicyResponse.parse(
      await this.query.execute(headers(request), target(id)),
    );
  }
  @Put(':accountId/groups')
  @Header('Cache-Control', 'no-store')
  async groups(
    @Req() request: IncomingMessage,
    @Param('accountId') id: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxAccountGroupPolicyResponse> {
    const parsed = MessageBoxUpdateAccountGroupsRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const result = await this.mutation.execute(
      headers(request),
      { accountId: target(id), ...parsed.data },
      correlation(request),
    );
    return MessageBoxAccountGroupPolicyResponse.parse(result);
  }
}
function target(value: unknown): string {
  const parsed = MessageBoxUuid.safeParse(value);
  if (!parsed.success) throw new BadRequestException();
  return parsed.data.toLowerCase();
}
function headers(request: IncomingMessage): LocalMutationHeaders {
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
