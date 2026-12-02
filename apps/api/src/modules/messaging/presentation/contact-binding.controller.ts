import type { IncomingMessage } from 'node:http';
import {
  Body,
  Controller,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ContactBindingFacade } from '../application/contact-binding.js';
import { bindingHeaders, bindingCommand, bindingResultJson } from './contact-binding-mapper.js';

@Controller({ path: 'conversations/:conversationId', version: '1' })
export class ContactBindingController {
  constructor(@Inject(ContactBindingFacade) private readonly binding: ContactBindingFacade) {}
  @Post('bind')
  @HttpCode(200)
  @Header('Content-Type', 'application/json')
  @Header('Cache-Control', 'no-store')
  async bind(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
    @Body() body: unknown,
  ): Promise<string> {
    const headers = bindingHeaders(request);
    const command = bindingCommand(request, params, query, body);
    return bindingResultJson(await this.binding.execute(headers, command));
  }
}
