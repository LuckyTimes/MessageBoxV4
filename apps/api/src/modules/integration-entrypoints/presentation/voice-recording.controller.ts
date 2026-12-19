import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseInterceptors,
} from '@nestjs/common';
import {
  VoiceRecordingParams,
  VoiceRecordingCancelRequest,
  VoiceRecordingReadQuery,
  VoiceRecordingOriginalKeyHeader,
  MessageBoxDialogRevision,
  MessageBoxUuid,
  type VoiceRecordingResponse,
} from '@app/contracts';
import { VoicePreparationConflictError, VoiceRecordingError } from '#modules/media';
import {
  parseAttachmentMultipart,
  voiceRecordingResponse,
  DurablePrepareVoiceRecording,
  ScopedVoiceRecordings,
  type VoiceDurableInput,
} from '#modules/media-entrypoints';
import { CabinetBrowserPolicy } from '../application/cabinet-browser-policy.js';
import { DialogScopeProducer } from '../application/dialog-scope.js';
import { dialogCredential } from '../application/dialog-embed-api.js';
import { CabinetSsoPrivacy } from './cabinet-sso-privacy.js';

const recordingMimeTypes = new Set(['audio/webm', 'audio/ogg', 'audio/mp4']);

function scopeRevision(revisions: string[] | undefined): number {
  const revision = MessageBoxDialogRevision.safeParse(
    revisions?.length === 1 ? revisions[0] : undefined,
  );
  if (!revision.success) throw new VoicePreparationConflictError();
  return revision.data;
}

function headers(request: IncomingMessage) {
  return {
    cookie: request.headers.cookie,
    authorization: request.headers.authorization,
    origin: request.headers.origin,
    csrfToken: request.headers['x-csrf-token'],
  };
}

function input(
  params: unknown,
  control: VoiceRecordingCancelRequest,
  bytes: Uint8Array,
  signal: AbortSignal,
): VoiceDurableInput {
  const parsed = VoiceRecordingParams.safeParse(params);
  if (!parsed.success) throw new VoiceRecordingError('invalid');
  return {
    key: control.key.toLowerCase(),
    accountId: parsed.data.accountId.toLowerCase(),
    conversationId: parsed.data.conversationId.toLowerCase(),
    command: {
      subjectId: parsed.data.subjectId.toLowerCase(),
      sessionId: control.session_id.toLowerCase(),
      generation: control.dialog_generation,
      assignmentVersion: control.assignment_version,
      messageId: null,
    },
    bytes,
    signal,
  };
}

function originalKey(request: IncomingMessage): string {
  const values = request.headersDistinct['x-messagebox-original-idempotency-key'];
  const header = VoiceRecordingOriginalKeyHeader.safeParse(
    values?.length === 1 ? values[0] : undefined,
  );
  if (!header.success) throw new VoiceRecordingError('invalid');
  const bytes = Buffer.from(header.data, 'base64url');
  const key = MessageBoxUuid.safeParse(bytes.toString('utf8'));
  if (!key.success || bytes.toString('base64url') !== header.data)
    throw new VoiceRecordingError('invalid');
  return key.data;
}

@UseInterceptors(CabinetSsoPrivacy)
@Controller({
  path: 'subjects/:subjectId/voice-recordings/:accountId/:conversationId',
  version: '1',
})
export class VoiceRecordingController {
  constructor(
    private readonly prepareVoice: DurablePrepareVoiceRecording,
    private readonly scoped: ScopedVoiceRecordings,
    private readonly browser: CabinetBrowserPolicy,
    private readonly scopes: DialogScopeProducer,
  ) {}

  @Post()
  @HttpCode(200)
  async prepare(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<VoiceRecordingResponse> {
    const selection = this.mutationSelection(request);
    const controller = new AbortController();
    const disconnect = () => {
      controller.abort();
    };
    response.once('close', disconnect);
    if (response.destroyed) disconnect();
    try {
      const parsed = await parseAttachmentMultipart(request);
      if (parsed.control.kind !== 'voice' || !recordingMimeTypes.has(parsed.content.mime))
        throw new VoiceRecordingError('invalid');
      const command = input(params, parsed.control, parsed.content.bytes, controller.signal);
      if (typeof selection === 'string')
        return voiceRecordingResponse(await this.prepareVoice.cabinet('prepare', selection, command));
      return selection
        ? await this.scoped.execute('prepare', selection, command)
        : voiceRecordingResponse(await this.prepareVoice.execute(headers(request), command));
    } finally {
      response.off('close', disconnect);
    }
  }

  @Post('cancel')
  @HttpCode(200)
  async cancel(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Body() body: unknown,
  ): Promise<VoiceRecordingResponse> {
    const selection = this.mutationSelection(request);
    const control = VoiceRecordingCancelRequest.safeParse(body);
    if (!control.success) throw new VoiceRecordingError('invalid');
    const command = input(params, control.data, new Uint8Array(), new AbortController().signal);
    if (typeof selection === 'string')
      return voiceRecordingResponse(await this.prepareVoice.cabinet('cancel', selection, command));
    return selection
      ? this.scoped.execute('cancel', selection, command)
      : voiceRecordingResponse(await this.prepareVoice.cancel(headers(request), command));
  }

  @Get()
  async read(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<VoiceRecordingResponse> {
    this.browser.requireAttachmentRead(request);
    const selection = this.selection(request);
    const parsed = VoiceRecordingReadQuery.safeParse(query);
    if (!parsed.success) throw new VoiceRecordingError('invalid');
    const control = { ...parsed.data, key: originalKey(request) };
    const controller = new AbortController();
    const disconnect = () => {
      controller.abort();
    };
    response.once('close', disconnect);
    if (response.destroyed) disconnect();
    try {
      const command = input(params, control, new Uint8Array(), controller.signal);
      if (typeof selection === 'string')
        return voiceRecordingResponse(await this.prepareVoice.cabinet('read', selection, command));
      return await this.scoped.execute('read', selection, command);
    } finally {
      response.off('close', disconnect);
    }
  }

  private mutationSelection(request: IncomingMessage) {
    if (request.headers.authorization === undefined) return undefined;
    const origin = request.headersDistinct['origin'];
    this.browser.require(origin?.length === 1 ? origin[0] : undefined);
    if (request.url?.includes('?')) throw new VoiceRecordingError('invalid');
    return this.selection(request);
  }

  private selection(request: IncomingMessage) {
    const raw = request.headersDistinct;
    const auth = raw['authorization'];
    const revisions = raw['x-messagebox-scope-revision'];
    if (auth?.length !== 1 || raw['cookie'] || raw['x-csrf-token'])
      throw new VoiceRecordingError('invalid');
    const cabinet = /^Bearer (mbs1\.[A-Za-z0-9_.-]{1,250})$/u.exec(auth[0] ?? '')?.[1];
    if (cabinet) {
      if (revisions !== undefined) throw new VoiceRecordingError('invalid');
      return cabinet;
    }
    const bearer = dialogCredential(
      {
        authorization: auth[0],
        cookie: request.headers.cookie,
        revision: undefined,
      },
      'Bearer',
    );
    return {
      bearer,
      scopeRevision: scopeRevision(revisions),
      issueUpload: this.issueUpload,
    };
  }

  private readonly issueUpload: Parameters<ScopedVoiceRecordings['execute']>[1]['issueUpload'] = (
    scope,
    proof,
  ) => this.scopes.issue(scope, proof, 'upload');
}
