import type { IncomingMessage, ServerResponse } from 'node:http';
import { Injectable, UnauthorizedException, type INestApplication } from '@nestjs/common';
import { MessageBoxPrivateProviderReadPath } from '@app/contracts';
import type { ProviderReceiptRequest } from '#modules/connections';

type Next = (error?: unknown) => void;
function isReceiptRoute(request: IncomingMessage): boolean {
  return (
    request.url?.split('?')[0]?.replace(/\/+$/u, '').toLowerCase() ===
    MessageBoxPrivateProviderReadPath
  );
}
function uniqueHeaders(raw: readonly string[]): Map<string, string> {
  if (raw.length % 2 !== 0) throw new UnauthorizedException();
  const result = new Map<string, string>();
  for (let index = 0; index < raw.length; index += 2) {
    const name = raw[index]?.toLowerCase(),
      value = raw[index + 1];
    if (!name || value === undefined || result.has(name)) throw new UnauthorizedException();
    result.set(name, value);
  }
  return result;
}
function expectedLength(envelope: Omit<ProviderReceiptRequest, 'body'>): number {
  if (envelope.method !== 'POST' || envelope.path !== MessageBoxPrivateProviderReadPath)
    throw new UnauthorizedException();
  const headers = uniqueHeaders(envelope.rawHeaders);
  if (
    headers.has('transfer-encoding') ||
    headers.has('content-encoding') ||
    headers.get('content-type') !== 'application/json'
  )
    throw new UnauthorizedException();
  const value = headers.get('content-length');
  if (!value || !/^(0|[1-9][0-9]*)$/u.test(value)) throw new UnauthorizedException();
  const length = Number(value);
  if (!Number.isSafeInteger(length) || length > 16384) throw new UnauthorizedException();
  return length;
}
class BoundedReceiptBytes {
  private readonly chunks: Buffer[] = [];
  private size = 0;
  constructor(private readonly expected: number) {}
  add(chunk: unknown): void {
    if (!Buffer.isBuffer(chunk)) throw new UnauthorizedException();
    const size = this.size + chunk.byteLength;
    if (size > this.expected || size > 16384) throw new UnauthorizedException();
    this.chunks.push(Buffer.from(chunk));
    this.size = size;
  }
  finish(): Buffer {
    if (this.size !== this.expected) throw new UnauthorizedException();
    return Buffer.concat(this.chunks, this.size);
  }
}
function readBody(request: IncomingMessage, expected: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const bytes = new BoundedReceiptBytes(expected);
    let settled = false;
    const cleanup = (): void => {
      clearTimeout(timer);
      request.off('data', data).off('end', end).off('aborted', fail);
    };
    const fail = (): void => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new UnauthorizedException());
    };
    const data = (chunk: unknown): void => {
      try {
        bytes.add(chunk);
      } catch {
        fail();
      }
    };
    const end = (): void => {
      if (settled) return;
      try {
        const body = bytes.finish();
        settled = true;
        cleanup();
        resolve(body);
      } catch {
        fail();
      }
    };
    const timer = setTimeout(fail, 1000);
    request.on('data', data).once('end', end).once('aborted', fail).once('error', fail);
    // An abort may be followed by error; retain its handler until close.
    request.once('close', () => {
      fail();
      request.off('error', fail);
    });
  });
}
function failRequest(request: IncomingMessage, response: ServerResponse, next: Next): void {
  request.pause();
  response.shouldKeepAlive = false;
  if (!response.headersSent) {
    response.setHeader('Connection', 'close');
    response.setHeader('Cache-Control', 'no-store');
  }
  next(new UnauthorizedException());
}
@Injectable()
export class ProviderReceiptBodies {
  private readonly captured = new WeakMap<IncomingMessage, ProviderReceiptRequest>();
  middleware(request: IncomingMessage, response: ServerResponse, next: Next): void {
    if (!isReceiptRoute(request)) {
      next();
      return;
    }
    response.setHeader('Cache-Control', 'no-store');
    void this.capture(request).then(
      () => {
        next();
      },
      () => {
        failRequest(request, response, next);
      },
    );
  }
  take(request: IncomingMessage): ProviderReceiptRequest {
    const captured = this.captured.get(request);
    if (!captured) throw new UnauthorizedException();
    this.captured.delete(request);
    return captured;
  }
  private async capture(request: IncomingMessage): Promise<void> {
    const envelope = Object.freeze({
      method: request.method ?? '',
      path: request.url ?? '',
      rawHeaders: Object.freeze([...request.rawHeaders]),
    });
    const length = expectedLength(envelope);
    if (request.destroyed || request.readableEnded) throw new UnauthorizedException();
    const body = await readBody(request, length);
    this.captured.set(request, Object.freeze({ ...envelope, body }));
  }
}
export function registerProviderReceiptBodyParser(app: INestApplication): void {
  const bodies = app.get(ProviderReceiptBodies);
  app.use((request: IncomingMessage, response: ServerResponse, next: Next) => {
    bodies.middleware(request, response, next);
  });
}
