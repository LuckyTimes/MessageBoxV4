import { adminReadHeaders } from '../application/tenant-admin-overview.use-case.js';
import { ProviderAccountStopUseCase } from '../application/provider-account-stop.use-case.js';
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
  Query,
  Req,
} from '@nestjs/common';
import {
  MessageBoxProviderAccountLifecycleRequest,
  MessageBoxCreateProviderAccountRequest,
  MessageBoxRenameProviderAccountRequest,
  MessageBoxProviderAccountCatalogRequest,
  MessageBoxProviderAccountResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { ProviderAccountLifecycleUseCase } from '../application/provider-account-lifecycle.use-case.js';
import {
  projectProviderAccount,
  ProviderAccountAdministrationUseCase,
} from '../application/provider-account-administration.use-case.js';

@Controller({ path: 'provider-accounts', version: '1' })
export class ProviderAccountsController {
  constructor(
    @Inject(ProviderAccountAdministrationUseCase)
    private readonly accounts: ProviderAccountAdministrationUseCase,
    @Inject(ProviderAccountLifecycleUseCase)
    private readonly lifecycle: ProviderAccountLifecycleUseCase,
    @Inject(ProviderAccountStopUseCase) private readonly stops: ProviderAccountStopUseCase,
  ) {}
  @Get()
  @Header('Cache-Control', 'no-store')
  async catalog(
    @Req() request: IncomingMessage,
    @Query() query: unknown,
  ): Promise<{ accounts: MessageBoxProviderAccountResponse[] }> {
    const parsed = MessageBoxProviderAccountCatalogRequest.safeParse(query);
    if (!parsed.success) throw new BadRequestException();
    const result = await this.accounts.execute(
      headers(request),
      {
        operation: 'catalog',
        limit: parsed.data.limit,
        ...(parsed.data.after ? { after: parsed.data.after.toLowerCase() } : {}),
      },
    );
    if (result.operation !== 'catalog') throw new InternalServerErrorException();
    return {
      accounts: result.accounts.map((account) => MessageBoxProviderAccountResponse.parse(account)),
    };
  }
  @Get(':accountId')
  @Header('Cache-Control', 'no-store')
  async read(
    @Req() request: IncomingMessage,
    @Param('accountId') id: unknown,
  ): Promise<MessageBoxProviderAccountResponse> {
    const result = await this.accounts.execute(headers(request), {
      operation: 'read',
      id: accountId(id),
    });
    if (result.operation !== 'account') throw new InternalServerErrorException();
    return MessageBoxProviderAccountResponse.parse(result.account);
  }
  @Post()
  @Header('Cache-Control', 'no-store')
  async create(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
  ): Promise<MessageBoxProviderAccountResponse> {
    const parsed = MessageBoxCreateProviderAccountRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const result = await this.accounts.execute(headers(request), {
      operation: 'create',
      ...parsed.data,
    });
    if (result.operation !== 'account') throw new InternalServerErrorException();
    return MessageBoxProviderAccountResponse.parse(result.account);
  }
  @Post(':accountId/stop-retry')
  @Header('Cache-Control', 'no-store')
  async retryStop(
    @Req() request: IncomingMessage,
    @Param('accountId') id: unknown,
  ): Promise<{ state: 'unknown' | 'unsupported' | 'completed' | 'no_pending' | 'superseded' }> {
    const controller = new AbortController();
    const abort = (): void => {
      controller.abort();
    };
    request.once('aborted', abort);
    try {
      return await this.stops.execute(headers(request), accountId(id), controller.signal);
    } finally {
      request.off('aborted', abort);
    }
  }
  @Post(':accountId/lifecycle')
  @Header('Cache-Control', 'no-store')
  async changeLifecycle(
    @Req() request: IncomingMessage,
    @Param('accountId') id: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxProviderAccountResponse> {
    const parsed = MessageBoxProviderAccountLifecycleRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const account = await this.lifecycle.execute(headers(request), {
      id: accountId(id),
      mutation: parsed.data,
    });
    return MessageBoxProviderAccountResponse.parse(projectProviderAccount(account));
  }
  @Patch(':accountId')
  @Header('Cache-Control', 'no-store')
  async rename(
    @Req() request: IncomingMessage,
    @Param('accountId') id: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxProviderAccountResponse> {
    const parsed = MessageBoxRenameProviderAccountRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const result = await this.accounts.execute(headers(request), {
      operation: 'rename',
      id: accountId(id),
      ...parsed.data,
    });
    if (result.operation !== 'account') throw new InternalServerErrorException();
    return MessageBoxProviderAccountResponse.parse(result.account);
  }
}
function headers(request: IncomingMessage) {
  return {
    ...adminReadHeaders(request),
    origin: request.headers.origin,
    csrfToken: request.headers['x-csrf-token'],
  };
}
function accountId(value: unknown): string {
  const parsed = MessageBoxUuid.safeParse(value);
  if (!parsed.success) throw new BadRequestException();
  return parsed.data.toLowerCase();
}
