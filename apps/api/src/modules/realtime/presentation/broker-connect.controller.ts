import {
  Body,
  Controller,
  ForbiddenException,
  Header,
  Headers,
  HttpCode,
  Post,
} from '@nestjs/common';
import { z } from 'zod';
import { BrokerConnect, type BrokerAdmission } from '../application/broker-connect.js';

const connect = z.object({
  data: z.strictObject({ ticket: z.string().regex(/^[A-Za-z0-9_-]{43}$/u) }),
});
const denied = { disconnect: { code: 3503, reason: 'Connection unavailable' } };

@Controller({ path: 'realtime/broker', version: '1' })
export class BrokerConnectController {
  constructor(private readonly tickets: BrokerConnect) {}

  @Post('connect')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async connect(
    @Headers('x-messagebox-broker-key') key: unknown,
    @Body() body: unknown,
  ): Promise<typeof denied | { result: BrokerAdmission }> {
    if (typeof key !== 'string' || !this.tickets.acceptsProxy(key)) throw new ForbiddenException();
    const input = connect.safeParse(body);
    if (!input.success) return denied;
    try {
      const result = await this.tickets.consume(input.data.data.ticket);
      return result ? { result } : denied;
    } catch {
      return denied;
    }
  }
}
