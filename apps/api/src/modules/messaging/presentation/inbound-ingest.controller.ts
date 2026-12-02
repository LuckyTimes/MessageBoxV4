import { InvalidInboundRequestError } from '../domain/inbound-ingest.js';
import { Body, Controller, Headers, Post } from '@nestjs/common';
import { InboundPollRequest, InboundPollResponse } from '@app/contracts';
import { InboundRuntimeFacade } from '../application/inbound-ingest-runtime.js';
@Controller('service/inbound')
export class InboundIngestController {
  constructor(private readonly runtime: InboundRuntimeFacade) {}
  @Post('poll')
  async poll(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: unknown,
  ): Promise<InboundPollResponse> {
    if (!InboundPollRequest.safeParse(body).success) throw new InvalidInboundRequestError();
    const credential = authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/u)?.[1] ?? '';
    return InboundPollResponse.parse(
      await this.runtime.poll(credential, AbortSignal.timeout(15_000)),
    );
  }
}
