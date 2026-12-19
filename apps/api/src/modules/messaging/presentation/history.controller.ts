import type { IncomingMessage } from 'node:http';
import { BadRequestException, Controller, Get, Header, Param, Query, Req } from '@nestjs/common';
import {
  MessageBoxHistoryParams,
  MessageBoxHistoryQuery,
  MessageBoxHistoryResponse,
  MessageBoxHistoryResponseWithCalls,
} from '@app/contracts';
import { PrivateDeliveryCredentials } from '../application/private-delivery-credentials.js';
import { LocalCookieAuthenticationFacade } from '#modules/identity';
import { DomainError } from '#shared/domain/domain-error';
import { ReadHistoryUseCase } from '../application/history-use-case.js';
import { CallHistoryTimelineReader } from '../application/call-history.repository.js';

class InvalidHistoryRequestError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid history request');
  }
}
class InvalidIncludeCallsError extends DomainError {
  readonly code = 'INVALID_INCLUDE_CALLS';
  readonly kind = 'validation';
  constructor() {
    super('Invalid call history option');
  }
}
function includeCallsMode(request: IncomingMessage): boolean {
  const parameters = new URL(request.url ?? '/', 'http://history.invalid').searchParams;
  let count = 0;
  for (const [name, value] of parameters) {
    if (name.startsWith('include_calls[')) throw new InvalidIncludeCallsError();
    if (name !== 'include_calls') continue;
    count += 1;
    if (count !== 1 || value !== '1') throw new InvalidIncludeCallsError();
  }
  return count === 1;
}
function assertNoBody(request: IncomingMessage): void {
  if (
    request.headers['transfer-encoding'] !== undefined ||
    (request.headers['content-length'] !== undefined && request.headers['content-length'] !== '0')
  )
    throw new BadRequestException();
}

@Controller({ path: 'subjects', version: '1' })
export class HistoryController {
  constructor(
    private readonly credentials: PrivateDeliveryCredentials,
    private readonly authentication: LocalCookieAuthenticationFacade,
    private readonly history: ReadHistoryUseCase,
    private readonly calls: CallHistoryTimelineReader,
  ) {}

  @Get(':subjectId/history')
  @Header('Cache-Control', 'no-store')
  async read(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<MessageBoxHistoryResponse | MessageBoxHistoryResponseWithCalls> {
    const includeCalls = includeCallsMode(request);
    const parsedParams = MessageBoxHistoryParams.safeParse(params);
    const parsedQuery = MessageBoxHistoryQuery.safeParse(query);
    if (!parsedParams.success) throw new InvalidHistoryRequestError();
    if (!parsedQuery.success) {
      if (parsedQuery.error.issues.some((issue) => issue.path[0] === 'include_calls'))
        throw new InvalidIncludeCallsError();
      throw new InvalidHistoryRequestError();
    }
    if ((parsedQuery.data.include_calls !== undefined) !== includeCalls)
      throw new InvalidIncludeCallsError();
    assertNoBody(request);
    const proof = await this.credentials.verifyWorkspaceRead(request, this.authentication);
    const read = {
      subjectId: parsedParams.data.subjectId,
      messenger: parsedQuery.data.messenger ?? null,
      cursor: parsedQuery.data.cursor ?? null,
      direction: parsedQuery.data.direction ?? null,
      includeCalls,
    };
    if (includeCalls)
      return MessageBoxHistoryResponseWithCalls.parse(
        await this.history.executeWithCalls(proof, read, this.calls),
      );
    return MessageBoxHistoryResponse.parse(await this.history.execute(proof, read));
  }
}
