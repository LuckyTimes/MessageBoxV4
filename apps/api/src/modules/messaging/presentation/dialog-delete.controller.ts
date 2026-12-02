import { isUtf8 } from 'node:buffer';
import type { IncomingMessage } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  MessageBoxDeletionCommandRequest,
  MessageBoxDeletionCommandResponse,
  MessageBoxDeletionOriginalKeyHeader,
  MessageBoxDeletionPreviewParams,
  MessageBoxDeletionPreviewQuery,
  MessageBoxDeletionPreviewResponse,
} from '@app/contracts';
import { LocalCookieAuthenticationFacade } from '#modules/identity';
import { DialogArchive, DialogDeletionPreview } from '../application/dialog-delete.js';
import { DialogArchiveOutcome } from '../application/dialog-archive-outcome.js';
import type { ArchiveResponse } from '../domain/dialog-delete.js';
import { assertTransferGetPayload } from './dialog-transfer-mapper.js';

function target(params: unknown, query: unknown): string {
  const parsed = MessageBoxDeletionPreviewParams.safeParse(params);
  if (!parsed.success || !MessageBoxDeletionPreviewQuery.safeParse(query).success)
    throw new BadRequestException();
  return parsed.data.id;
}

function originalClientKey(request: IncomingMessage): string {
  const values = request.headersDistinct['x-messagebox-original-idempotency-key'];
  const parsed = MessageBoxDeletionOriginalKeyHeader.safeParse(
    values?.length === 1 ? values[0] : undefined,
  );
  if (!parsed.success) throw new BadRequestException();
  const decoded = Buffer.from(parsed.data, 'base64url');
  if (
    decoded.length < 8 ||
    decoded.length > 128 ||
    decoded.toString('base64url') !== parsed.data ||
    !isUtf8(decoded) ||
    decoded.includes(0)
  )
    throw new BadRequestException();
  return decoded.toString('utf8');
}

function archiveResponse({ outcome, current }: ArchiveResponse): MessageBoxDeletionCommandResponse {
  return MessageBoxDeletionCommandResponse.parse({
    outcome: {
      subject_id: outcome.subjectId,
      operation: outcome.kind,
      applied_subject_version: outcome.subjectVersion,
      applied_dialog_generation: outcome.dialogGeneration,
      send_reconciliation_required: outcome.sendReconciliationRequired,
      cleanup: outcome.cleanup,
    },
    current: {
      archived: current.archivedAt !== null,
      subject_version: current.version,
      dialog_generation: current.dialogGeneration,
    },
  });
}

@Controller({ path: 'subjects/:id', version: '1' })
export class DialogDeletionPreviewController {
  constructor(
    private readonly authentication: LocalCookieAuthenticationFacade,
    private readonly preview: DialogDeletionPreview,
    private readonly archive: DialogArchive,
    private readonly outcome: DialogArchiveOutcome,
  ) {}

  @Get('deletion-preview')
  @Header('Cache-Control', 'no-store')
  async get(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<MessageBoxDeletionPreviewResponse> {
    const id = target(params, query);
    assertTransferGetPayload(request);
    const proof = await this.authentication.verify({
      cookie: request.headers.cookie,
      authorization: request.headers.authorization,
    });
    const { subject, channels, deletionVersion } = await this.preview.execute(proof, id);
    return MessageBoxDeletionPreviewResponse.parse({
      subject_id: subject.id,
      subject_version: subject.version,
      assignment_version: subject.assignmentVersion,
      dialog_generation: subject.dialogGeneration,
      deletion_version: deletionVersion,
      archived: subject.archived,
      active_session_id: subject.activeSessionId,
      contact_preserved: true,
      channels: channels.map((channel) => ({
        account_id: channel.accountId,
        conversation_id: channel.conversationId,
        platform: channel.platform,
        label: null,
      })),
      available_operations: ['archive'],
    });
  }

  @Get('deletion-command-outcome')
  @Header('Cache-Control', 'no-store')
  async readOutcome(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<MessageBoxDeletionCommandResponse> {
    const id = target(params, query);
    assertTransferGetPayload(request);
    const key = originalClientKey(request);
    const proof = await this.authentication.verify({
      cookie: request.headers.cookie,
      authorization: request.headers.authorization,
    });
    return archiveResponse(await this.outcome.execute(proof, id, key));
  }

  @Post('deletion-commands')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async post(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
    @Body() body: unknown,
  ): Promise<MessageBoxDeletionCommandResponse> {
    const id = target(params, query);
    const parsed = MessageBoxDeletionCommandRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const result = await this.archive.execute(
      {
        cookie: request.headers.cookie,
        authorization: request.headers.authorization,
        origin: request.headers.origin,
        csrfToken: request.headers['x-csrf-token'],
      },
      {
        subjectId: id,
        idempotencyKey: parsed.data.idempotency_key,
        deletionVersion: parsed.data.deletion_version,
      },
    );
    return archiveResponse(result);
  }
}
