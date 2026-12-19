import type { TransactionScope } from '#platform/database/transaction-scope';
import { mediaSession } from '../application/cabinet-credentials.js';
import { CabinetRequestFacade, CabinetSsoFacade } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { BadRequestException, Inject, Controller, Get, Param, Req, Res } from '@nestjs/common';
import {
  MessageBoxPrivateRichContentQuery,
  MessageBoxPrivateStoryPageQuery,
  MessageBoxStoryPageResponse,
  MessageBoxStoryMetadataResponse,
  MessageBoxUuid,
} from '@app/contracts';
import type { RichContentPeerTarget } from '#modules/messaging';
import { AccessFacade } from '#modules/access';
import { LocalAuthenticationFacade, LocalCookieAuthenticationFacade } from '#modules/identity';
import { DomainError } from '#shared/domain/domain-error';
import { PrivateRichContent } from '../application/private-rich-content.js';
import type {
  CurrentRichContentAdmission,
  PrivateResource,
  PrivateResourceOutput,
} from '../application/private-rich-content-admission.js';
import { setMediaDeliveryPrivacyHeaders } from './media-delivery.controller.js';

function hasBody(request: IncomingMessage): boolean {
  const lengths = request.headersDistinct['content-length'];
  if (request.headersDistinct['transfer-encoding'] !== undefined) return true;
  return lengths !== undefined && (lengths.length !== 1 || lengths[0] !== '0');
}

function privateQuery(request: IncomingMessage) {
  const url = new URL(request.url ?? '/', 'http://local.invalid');
  const keys = [...url.searchParams.keys()];
  if (url.hash || new Set(keys).size !== keys.length || hasBody(request))
    throw new BadRequestException();
  return Object.fromEntries(url.searchParams);
}

export function privateResourceInput(
  request: IncomingMessage,
  resource: PrivateResource,
): Omit<RichContentPeerTarget, 'subjectId'> & { cursor?: string } {
  const schema =
    resource.surface === 'stories'
      ? MessageBoxPrivateStoryPageQuery
      : MessageBoxPrivateRichContentQuery;
  const query = schema.safeParse(privateQuery(request));
  if (
    !query.success ||
    ('storyId' in resource && !MessageBoxUuid.safeParse(resource.storyId).success)
  )
    throw new BadRequestException();
  const cursor =
    'cursor' in query.data && typeof query.data.cursor === 'string' ? query.data.cursor : undefined;
  return {
    accountId: query.data.account_id,
    conversationId: query.data.conversation_id,
    expectedGeneration: query.data.dialog_generation,
    ...(cursor ? { cursor } : {}),
  };
}

export function canonicalPrivateResource(
  resource: PrivateResource,
  cursor: string | undefined,
): PrivateResource {
  if ('storyId' in resource) return { ...resource, storyId: resource.storyId.toLowerCase() };
  return resource.surface === 'stories' && cursor ? { ...resource, cursor } : resource;
}

export async function servePrivateResource(
  request: IncomingMessage,
  response: ServerResponse,
  run: (signal: AbortSignal, write: (output: PrivateResourceOutput) => void) => Promise<void>,
): Promise<void> {
  const abort = new AbortController();
  const close = () => {
    if (!response.writableFinished) abort.abort();
  };
  request.on('aborted', close);
  response.on('close', close);
  setMediaDeliveryPrivacyHeaders(response);
  response.setHeader('Referrer-Policy', 'no-referrer');
  try {
    await run(abort.signal, (output) => {
      abort.signal.throwIfAborted();
      if ('page' in output) {
        response.setHeader('Content-Type', 'application/json');
        response.end(JSON.stringify(MessageBoxStoryPageResponse.parse(output.page)));
        return;
      }
      if ('status' in output) {
        const json = JSON.stringify(MessageBoxStoryMetadataResponse.parse(output));
        response.setHeader('Content-Type', 'application/json');
        response.end(json);
        return;
      }
      response.setHeader('Content-Type', output.mime);
      response.setHeader('Content-Length', output.bytes.byteLength);
      response.end(request.method === 'HEAD' ? undefined : Buffer.from(output.bytes));
    });
  } catch (error) {
    if (!abort.signal.aborted && !response.headersSent) throw error;
    if (!response.writableFinished) response.destroy();
  } finally {
    request.off('aborted', close);
    response.off('close', close);
  }
}

class CabinetResourceDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';

  constructor() {
    super('Access denied.');
  }
}

@Controller({ path: 'subjects/:subjectId', version: '1' })
export class CabinetPrivateRichContentController {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AppConfig) private readonly config: AppConfig | null = null;
  constructor(
    private readonly authentication: LocalCookieAuthenticationFacade,
    private readonly local: LocalAuthenticationFacade,
    private readonly access: AccessFacade,
    private readonly media: PrivateRichContent,
  ) {}

  @Get('stories')
  stories(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param('subjectId') subjectId: string,
  ): Promise<void> {
    return this.serve(request, response, subjectId, { surface: 'stories' });
  }

  @Get('stories/:storyId')
  story(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param('subjectId') subjectId: string,
    @Param('storyId') storyId: string,
  ): Promise<void> {
    return this.serve(request, response, subjectId, { surface: 'story', storyId });
  }

  @Get('stories/:storyId/content')
  storyContent(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param('subjectId') subjectId: string,
    @Param('storyId') storyId: string,
  ): Promise<void> {
    return this.serve(request, response, subjectId, { surface: 'story-content', storyId });
  }

  @Get('avatar')
  avatar(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param('subjectId') subjectId: string,
  ): Promise<void> {
    return this.serve(request, response, subjectId, { surface: 'avatar' });
  }

  private async admission(
    request: IncomingMessage,
    signal: AbortSignal,
  ): Promise<CurrentRichContentAdmission> {
    const headers = CabinetRequestFacade.headers(request);
    if ((request.headersDistinct['cookie']?.length ?? 0) > 1) throw new CabinetResourceDenied();
    const full = await mediaSession(headers, this.cabinet, this.config, false);
    const proof = full?.proof ?? (await this.authentication.verify(headers, signal));
    const kind = full ? 'full_iframe' : 'local_cookie';
    return {
      proof,
      kind,
      tenantId: full?.tenantId ?? this.local.resolve(proof).tenantId,
      context: (scope) => this.access.resolveCurrentContext(scope, { kind, proof }),
      ...(full && { authorize: async (scope: TransactionScope) => (await full.current(scope)).id }),
    };
  }

  private serve(
    request: IncomingMessage,
    response: ServerResponse,
    subjectId: string,
    resource: PrivateResource,
  ) {
    return servePrivateResource(request, response, async (signal, write) => {
      const admission = await this.admission(request, signal);
      if (
        (resource.surface === 'stories' || resource.surface === 'story') &&
        request.method !== 'GET'
      )
        throw new BadRequestException();
      if (!MessageBoxUuid.safeParse(subjectId).success) throw new BadRequestException();
      const { cursor, ...selectors } = privateResourceInput(request, resource);
      await this.media.deliver(
        {
          admission,
          target: { ...selectors, subjectId: subjectId.toLowerCase() },
          resource: canonicalPrivateResource(resource, cursor),
          signal,
        },
        write,
      );
    });
  }
}
