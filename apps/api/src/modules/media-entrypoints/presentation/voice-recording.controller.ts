import type { IncomingMessage, ServerResponse } from 'node:http';
import { Body, Controller, Header, HttpCode, Param, Post, Req, Res } from '@nestjs/common';
import {
  VoiceRecordingParams,
  VoiceRecordingResponse,
  VoiceRecordingCancelRequest,
} from '@app/contracts';
import { VoiceRecordingError, type VoicePreparationRecord } from '#modules/media';
import { DurablePrepareVoiceRecording } from '../application/voice-recording-durable.js';
import { parseAttachmentMultipart } from './attachment-multipart.js';

const recordingMimeTypes = new Set(['audio/webm', 'audio/ogg', 'audio/mp4']);

function headers(request: IncomingMessage) {
  return {
    cookie: request.headers.cookie,
    authorization: request.headers.authorization,
    origin: request.headers.origin,
    csrfToken: request.headers['x-csrf-token'],
  };
}
export function voiceRecordingResponse(row: VoicePreparationRecord): VoiceRecordingResponse {
  return VoiceRecordingResponse.parse({
    id: row.id,
    key: row.key,
    upload_id: row.uploadId,
    state: row.state,
    input_sha256: row.inputSha256,
    normalized_sha256: row.normalizedSha256,
    bytes: row.normalizedBytes,
    duration_ms: row.durationMs,
    attempt: row.attempt,
  });
}
function input(
  params: unknown,
  control: VoiceRecordingCancelRequest,
  bytes: Uint8Array,
  signal: AbortSignal,
) {
  const parsed = VoiceRecordingParams.safeParse(params);
  if (!parsed.success) throw new VoiceRecordingError('invalid');
  return {
    key: control.key,
    accountId: parsed.data.accountId,
    conversationId: parsed.data.conversationId,
    command: {
      subjectId: parsed.data.subjectId,
      sessionId: control.session_id,
      generation: control.dialog_generation,
      assignmentVersion: control.assignment_version,
      messageId: null,
    },
    bytes,
    signal,
  };
}
@Controller({
  path: 'subjects/:subjectId/voice-recordings/:accountId/:conversationId',
  version: '1',
})
export class VoiceRecordingController {
  constructor(private readonly prepareVoice: DurablePrepareVoiceRecording) {}
  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async prepare(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<VoiceRecordingResponse> {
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
      return voiceRecordingResponse(
        await this.prepareVoice.execute(
          headers(request),
          input(params, parsed.control, parsed.content.bytes, controller.signal),
        ),
      );
    } finally {
      response.off('close', disconnect);
    }
  }
  @Post('cancel')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async cancel(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Body() body: unknown,
  ): Promise<VoiceRecordingResponse> {
    const control = VoiceRecordingCancelRequest.safeParse(body);
    if (!control.success) throw new VoiceRecordingError('invalid');
    return voiceRecordingResponse(
      await this.prepareVoice.cancel(
        headers(request),
        input(params, control.data, new Uint8Array(), new AbortController().signal),
      ),
    );
  }
}
