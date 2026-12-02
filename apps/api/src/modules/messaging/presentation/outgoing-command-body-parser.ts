import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  BadRequestException,
  InternalServerErrorException,
  PayloadTooLargeException,
  type INestApplication,
} from '@nestjs/common';
import { json, type JsonOptions, type Next } from 'body-parser';

function isOutgoingPost(request: IncomingMessage): boolean {
  return request.method === 'POST' && /^\/api\/v1\/messages\/?(?:\?.*)?$/i.test(request.url ?? '');
}
function parserError(error: unknown): Error {
  const type: unknown =
    error instanceof Error ? Object.getOwnPropertyDescriptor(error, 'type')?.value : undefined;
  if (type === 'entity.too.large') return new PayloadTooLargeException();
  if (type === 'entity.parse.failed') return new BadRequestException();
  return new InternalServerErrorException();
}
/** Installed body-parser supports numeric limits; the shared declaration covers contacts only. */
const options: JsonOptions & Readonly<{ limit: number }> = {
  limit: 1024 * 1024,
  verify: () => undefined,
};
export function registerOutgoingCommandBodyParser(app: INestApplication): void {
  const parse = json(options);
  app.use((request: IncomingMessage, response: ServerResponse, next: Next): void => {
    if (!isOutgoingPost(request)) {
      next();
      return;
    }
    response.setHeader('Cache-Control', 'no-store');
    parse(request, response, (error?: unknown): void => {
      if (error === undefined || error === null) next();
      else next(parserError(error));
    });
  });
}
