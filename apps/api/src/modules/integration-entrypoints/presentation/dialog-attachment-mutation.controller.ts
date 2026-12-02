import type { IncomingMessage } from 'node:http';
import { Body, Controller, HttpCode, Param, Post, Req } from '@nestjs/common';
import {
  AttachmentAssociationRequest,
  MessageBoxUuid,
  type AttachmentUploadResponse,
} from '@app/contracts';
import { InvalidAttachmentError } from '#modules/media';
import { attachmentUploadResponse, parseAttachmentMultipart } from '#modules/media-entrypoints';
import { DialogAttachmentMutation } from '../application/dialog-attachment-mutation.js';
import { CabinetBrowserPolicy } from '../application/cabinet-browser-policy.js';
import { dialogCredential, type DialogHeaders } from '../application/dialog-embed-api.js';

@Controller({ path: 'dialog-embed', version: '1' })
export class DialogAttachmentMutationController {
  constructor(
    private readonly mutations: DialogAttachmentMutation,
    private readonly browser: CabinetBrowserPolicy,
  ) {}

  @Post('attachments')
  @HttpCode(200)
  async upload(@Req() request: IncomingMessage): Promise<AttachmentUploadResponse> {
    const headers = this.headers(request);
    const { control, content } = await parseAttachmentMultipart(request);
    return attachmentUploadResponse(await this.mutations.upload(headers, control, content));
  }

  @Post('messages/:messageId/attachments')
  @HttpCode(200)
  async attach(
    @Req() request: IncomingMessage,
    @Param('messageId') id: unknown,
    @Body() body: unknown,
  ): Promise<AttachmentUploadResponse> {
    const headers = this.headers(request);
    const message = MessageBoxUuid.safeParse(id);
    const input = AttachmentAssociationRequest.safeParse(body);
    if (!message.success || !input.success) throw new InvalidAttachmentError();
    return attachmentUploadResponse(
      await this.mutations.attach(headers, message.data.toLowerCase(), input.data),
    );
  }

  private headers(request: IncomingMessage): DialogHeaders {
    const fields = request.headersDistinct;
    this.browser.require(fields['origin']?.length === 1 ? fields['origin'][0] : undefined);
    const revisions = fields['x-messagebox-scope-revision'] ?? [];
    const headers = {
      authorization: fields['authorization']?.length === 1 ? fields['authorization'][0] : undefined,
      cookie: fields['cookie'],
      revision: revisions.length === 1 ? revisions[0] : undefined,
    };
    // Reject mixed or missing credentials before reading the multipart stream.
    dialogCredential(headers, 'Bearer');
    return headers;
  }
}
