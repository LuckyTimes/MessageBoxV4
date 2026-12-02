import { CallQuery } from '../application/call-query.js';
import type { IncomingMessage } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Header,
  HttpCode,
  Inject,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  MessageBoxCallControlRequest,
  MessageBoxCallResponse,
  MessageBoxCallListRequest,
  MessageBoxCallListResponse,
} from '@app/contracts';
import { CallControl } from '../application/call-control.js';
import type { CallRecord } from '../domain/call-control.js';

export function callResponse(record: CallRecord): MessageBoxCallResponse {
  return MessageBoxCallResponse.parse({
    id: record.id,
    account_id: record.accountId,
    subject_id: record.subjectId,
    conversation_id: record.conversationId,
    provider: record.provider,
    direction: record.direction,
    state: record.state,
    revision: record.revision,
    lease_generation: record.leaseGeneration,
    lease_expires_at: new Date(record.leaseUntil).toISOString(),
    muted: record.muted,
    controls_available:
      record.leaseUntil > Date.now() && record.state !== 'ended' && record.state !== 'failed',
    recovery:
      record.state === 'prepared'
        ? 'explicit_resume'
        : record.state === 'unknown'
          ? 'reconcile'
          : 'none',
  });
}
@Controller({ path: 'calls/control', version: '1' })
export class CallControlController {
  constructor(
    @Inject(CallControl) private readonly calls: CallControl,
    @Inject(CallQuery) private readonly query: CallQuery,
  ) {}
  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async post(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
    @Query() query: unknown,
  ): Promise<MessageBoxCallResponse> {
    const parsed = MessageBoxCallControlRequest.safeParse(body);
    if (
      !parsed.success ||
      typeof query !== 'object' ||
      query === null ||
      Object.keys(query).length !== 0
    )
      throw new BadRequestException();
    const record = await this.calls.execute(
      {
        cookie: request.headers.cookie,
        authorization: request.headers.authorization,
        origin: request.headers.origin,
        csrfToken: request.headers['x-csrf-token'],
      },
      parsed.data,
    );
    return callResponse(record);
  }
  @Post('query')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async list(
    @Req() request: IncomingMessage,
    @Body() body: unknown,
  ): Promise<MessageBoxCallListResponse> {
    const parsed = MessageBoxCallListRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const accounts = await this.query.execute(
      {
        cookie: request.headers.cookie,
        authorization: request.headers.authorization,
        origin: request.headers.origin,
        csrfToken: request.headers['x-csrf-token'],
      },
      parsed.data,
    );
    return MessageBoxCallListResponse.parse({
      accounts: accounts.map((account) => ({
        account_id: account.accountId,
        calls: account.calls.map(callResponse),
      })),
    });
  }
}
