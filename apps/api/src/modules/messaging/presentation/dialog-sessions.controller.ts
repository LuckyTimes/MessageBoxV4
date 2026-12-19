import type { IncomingMessage } from 'node:http';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  MessageBoxSessionParams,
  MessageBoxSessionQuery,
  MessageBoxSessionCommandRequest,
  MessageBoxSessionCommandResponse,
  MessageBoxSessionStateResponse,
} from '@app/contracts';
import {
  PrivateDeliveryCredentials,
  DialogActionCredentials,
  actionHeaders,
} from '../application/private-delivery-credentials.js';
import { DialogSessionsFacade } from '../application/dialog-sessions.facade.js';
import { GetSessionStateUseCase } from '../application/get-session-state.use-case.js';

function target(params: unknown, query: unknown): string {
  const parsed = MessageBoxSessionParams.safeParse(params);
  if (!parsed.success || !MessageBoxSessionQuery.safeParse(query).success)
    throw new BadRequestException();
  return parsed.data.id;
}
@Controller({ path: 'subjects/:id', version: '1' })
export class DialogSessionsController {
  constructor(
    private readonly credentials: PrivateDeliveryCredentials,
    private readonly authentication: DialogActionCredentials,
    @Inject(DialogSessionsFacade) private readonly commands: DialogSessionsFacade,
    @Inject(GetSessionStateUseCase) private readonly states: GetSessionStateUseCase,
  ) {}
  @Get('session')
  @Header('Content-Type', 'application/json')
  @Header('Cache-Control', 'no-store')
  async get(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
  ): Promise<string> {
    const id = target(params, query);
    if (
      request.headers['transfer-encoding'] !== undefined ||
      (request.headers['content-length'] !== undefined && request.headers['content-length'] !== '0')
    )
      throw new BadRequestException();
    const proof = await this.authentication.verifyRead(request, this.credentials);
    return JSON.stringify(
      MessageBoxSessionStateResponse.parse(await this.states.execute(proof, id)),
    );
  }
  @Post('session-commands')
  @HttpCode(200)
  @Header('Content-Type', 'application/json')
  @Header('Cache-Control', 'no-store')
  async post(
    @Req() request: IncomingMessage,
    @Param() params: unknown,
    @Query() query: unknown,
    @Body() body: unknown,
  ): Promise<string> {
    const id = target(params, query);
    const parsed = MessageBoxSessionCommandRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const data = parsed.data;
    const command = {
      subjectId: id,
      action: data.action,
      idempotencyKey: data.idempotency_key,
      expectedVersion: data.expected_version,
      expectedGeneration: data.dialog_generation,
      ...(data.expected_assignment_version === undefined
        ? {}
        : { expectedAssignmentVersion: data.expected_assignment_version }),
      ...(data.session_id === undefined ? {} : { expectedSessionId: data.session_id }),
      ...(data.group_id === undefined ? {} : { claimGroupId: data.group_id }),
      ...(data.resume_archived === undefined ? {} : { resumeArchived: data.resume_archived }),
    };
    const full = request.headers.authorization?.startsWith('Bearer mbs1.');
    if (full && data.expected_assignment_version === undefined) throw new BadRequestException();
    const result = full
      ? await this.states.command(await this.credentials.verifyCabinetPost(request), command)
      : await this.commands.execute(actionHeaders(request), command);
    return JSON.stringify(
      MessageBoxSessionCommandResponse.parse({
        outcome: { subject_id: result.outcome.subjectId, version: result.outcome.version },
        current: result.current,
      }),
    );
  }
}
