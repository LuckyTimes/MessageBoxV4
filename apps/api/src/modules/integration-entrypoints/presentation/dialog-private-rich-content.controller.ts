import type { IncomingMessage, ServerResponse } from 'node:http';
import { Controller, Get, Param, Req, Res } from '@nestjs/common';
import {
  PrivateRichContent,
  privateResourceInput,
  canonicalPrivateResource,
  servePrivateResource,
  type PrivateResource,
} from '#modules/media-entrypoints';
import { DomainError } from '#shared/domain/domain-error';
import { CabinetBrowserPolicy } from '../application/cabinet-browser-policy.js';
import { dialogCredential } from '../application/dialog-embed-api.js';
import { DialogRichContentAdmission } from '../application/dialog-private-rich-content.js';

class RichContentDialogDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';

  constructor() {
    super('Access denied.');
  }
}

function template(resource: PrivateResource) {
  const base = '/api/v1/dialog-embed';
  if (resource.surface === 'avatar') return base + '/avatar';
  if (resource.surface === 'stories') return base + '/stories';
  return base + '/stories/:storyId' + (resource.surface === 'story-content' ? '/content' : '');
}

function credential(request: IncomingMessage, resource: PrivateResource) {
  const { method, headersDistinct: headers } = request;
  if (
    (method !== 'GET' && method !== 'HEAD') ||
    (method === 'HEAD' && (resource.surface === 'story' || resource.surface === 'stories'))
  )
    throw new RichContentDialogDenied();
  if (headers['authorization']?.length !== 1 || headers['cookie'] !== undefined)
    throw new RichContentDialogDenied();
  const bearer = dialogCredential(
    {
      authorization: headers['authorization'][0],
      cookie: undefined,
      revision: undefined,
    },
    'Bearer',
  );
  return { bearer, method, revision: headers['x-messagebox-scope-revision'] } as const;
}

@Controller({ path: 'dialog-embed', version: '1' })
export class DialogPrivateRichContentController {
  constructor(
    private readonly authentication: DialogRichContentAdmission,
    private readonly media: PrivateRichContent,
    private readonly browser: CabinetBrowserPolicy,
  ) {}

  @Get('stories')
  stories(@Req() request: IncomingMessage, @Res() response: ServerResponse): Promise<void> {
    this.browser.requireDialogRead(request);
    return this.serve(request, response, { surface: 'stories' });
  }

  @Get('stories/:storyId')
  story(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param('storyId') storyId: string,
  ): Promise<void> {
    return this.serve(request, response, { surface: 'story', storyId });
  }

  @Get('stories/:storyId/content')
  storyContent(
    @Req() request: IncomingMessage,
    @Res() response: ServerResponse,
    @Param('storyId') storyId: string,
  ): Promise<void> {
    return this.serve(request, response, { surface: 'story-content', storyId });
  }

  @Get('avatar')
  avatar(@Req() request: IncomingMessage, @Res() response: ServerResponse): Promise<void> {
    return this.serve(request, response, { surface: 'avatar' });
  }

  private serve(request: IncomingMessage, response: ServerResponse, resource: PrivateResource) {
    return servePrivateResource(request, response, async (signal, write) => {
      const headers = credential(request, resource);
      const { cursor, ...selectors } = privateResourceInput(request, resource);
      const { admission, subjectId } = await this.authentication.read(
        {
          ...headers,
          expectedGeneration: selectors.expectedGeneration,
          pathTemplate: template(resource),
        },
        signal,
      );
      await this.media.deliver(
        {
          admission,
          target: { ...selectors, subjectId },
          signal,
          resource: canonicalPrivateResource(resource, cursor),
        },
        write,
      );
    });
  }
}
