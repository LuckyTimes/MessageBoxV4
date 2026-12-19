import { callMediaHeaders } from './call-media.controller.js';
import { CallQuery, type CallViews } from '../application/call-query.js';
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

export function callResponse(record: CallRecord, controlsAvailable = true): MessageBoxCallResponse {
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
      controlsAvailable &&
      record.leaseUntil > Date.now() &&
      record.state !== 'ended' &&
      record.state !== 'failed',
    recovery:
      record.state === 'prepared'
        ? 'explicit_resume'
        : record.state === 'unknown' && (controlsAvailable || record.pendingEffectId !== null)
          ? 'reconcile'
          : 'none',
  });
}
function callViews({ records, incoming }: CallViews) {
  const calls = records.map(({ call, mine }) => ({
    id: call.id,
    provider: call.provider,
    direction: call.direction,
    state: call.state,
    mine,
    can_claim: false,
  }));
  if (!incoming) return calls;
  return [
    {
      id: null,
      provider: incoming.provider,
      direction: 'incoming',
      state: 'ringing',
      mine: false,
      can_claim: incoming.canClaim,
    },
    ...calls,
  ];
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
      request.url !== '/api/v1/calls/control' ||
      typeof query !== 'object' ||
      query === null ||
      Object.keys(query).length !== 0
    )
      throw new BadRequestException();
    const record = await this.calls.execute(callMediaHeaders(request), parsed.data);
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
    if (!parsed.success || request.url !== '/api/v1/calls/control/query')
      throw new BadRequestException();
    const accounts = await this.query.execute(callMediaHeaders(request), parsed.data);
    return MessageBoxCallListResponse.parse({
      accounts: accounts.map((account) => ({
        account_id: account.accountId,
        calls: account.calls.map((call) => callResponse(call, account.controlsAvailable)),
        ...(account.views === undefined ? {} : { call_views: callViews(account.views) }),
        ...(account.availability === undefined
          ? {}
          : { directional_availability: account.availability }),
      })),
    });
  }
}
