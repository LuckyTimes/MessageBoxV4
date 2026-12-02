import type { IncomingMessage } from 'node:http';
import { Body, Controller, Header, HttpCode, Param, Post, Req } from '@nestjs/common';
import {
  AttachmentAssociationRequest,
  AttachmentUploadResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { InvalidAttachmentError, type UploadMetadata } from '#modules/media';
import { AttachmentUseCase } from '../application/attachments.use-case.js';
import { parseAttachmentMultipart } from './attachment-multipart.js';

function headers(request: IncomingMessage) {
  return {
    cookie: request.headers.cookie,
    authorization: request.headers.authorization,
    origin: request.headers.origin,
    csrfToken: request.headers['x-csrf-token'],
  };
}
function response(row: UploadMetadata): AttachmentUploadResponse {
  return AttachmentUploadResponse.parse({
    id: row.id,
    subject_id: row.subjectId,
    kind: row.kind,
    filename: row.filename,
    mime: row.mime,
    bytes: row.bytes,
    sha256: row.sha256,
    state: row.state,
    message_id: row.messageId,
    attachment_id: row.attachmentId,
  });
}
function id(value: unknown): string {
  const parsed = MessageBoxUuid.safeParse(value);
  if (!parsed.success) throw new InvalidAttachmentError();
  return parsed.data.toLowerCase();
}
@Controller({ path: 'subjects', version: '1' })
export class AttachmentsController {
  constructor(private readonly attachments: AttachmentUseCase) {}
  @Post(':subjectId/attachments')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async upload(
    @Req() request: IncomingMessage,
    @Param('subjectId') subjectId: unknown,
  ): Promise<AttachmentUploadResponse> {
    const subject = id(subjectId);
    const { control, content } = await parseAttachmentMultipart(request);
    return response(
      await this.attachments.upload(headers(request), {
        command: {
          subjectId: subject,
          sessionId: control.session_id,
          generation: control.dialog_generation,
          assignmentVersion: control.assignment_version,
          messageId: null,
        },
        key: control.key,
        content,
      }),
    );
  }
  @Post(':subjectId/messages/:messageId/attachments')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async associate(
    @Req() request: IncomingMessage,
    @Param() params: Readonly<Record<string, unknown>>,
    @Body() body: unknown,
  ): Promise<AttachmentUploadResponse> {
    const parsed = AttachmentAssociationRequest.safeParse(body);
    if (!parsed.success) throw new InvalidAttachmentError();
    const value = parsed.data;
    return response(
      await this.attachments.associate(headers(request), {
        command: {
          subjectId: id(params['subjectId']),
          messageId: id(params['messageId']),
          sessionId: value.session_id,
          generation: value.dialog_generation,
          assignmentVersion: value.assignment_version,
        },
        key: value.key,
        uploadId: value.upload_id,
      }),
    );
  }
}
