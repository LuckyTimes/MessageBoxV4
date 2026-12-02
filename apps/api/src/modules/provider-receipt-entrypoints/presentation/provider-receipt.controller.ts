import type { IncomingMessage } from 'node:http';
import { Controller, Header, HttpCode, Post, Req } from '@nestjs/common';
import { MessageBoxPrivateProviderReadResponse } from '@app/contracts';
import { ProviderReceiptIngress } from '../application/provider-receipt-ingress.js';
import { ProviderReceiptBodies } from './provider-receipt-body.js';

@Controller({ path: 'internal/provider-read-receipts', version: '1' })
export class ProviderReceiptController {
  constructor(
    private readonly ingress: ProviderReceiptIngress,
    private readonly bodies: ProviderReceiptBodies,
  ) {}
  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async receive(@Req() request: IncomingMessage): Promise<MessageBoxPrivateProviderReadResponse> {
    return MessageBoxPrivateProviderReadResponse.parse(
      await this.ingress.execute(this.bodies.take(request)),
    );
  }
}
