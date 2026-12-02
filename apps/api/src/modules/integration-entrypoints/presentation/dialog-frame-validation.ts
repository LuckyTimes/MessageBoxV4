import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import {
  MessageBoxDialogExchangeRequest,
  MessageBoxDialogSdkFrameMetadataV1,
  MessageBoxIntegrationOrigin,
} from '@app/contracts';
import type { DialogEmbedUseCase } from '../application/dialog-embed-api.js';

const privatePath = '/_messagebox/dialog-frame';
const privateHost = 'dialog-frame-validator';
const launchHeader = 'x-dialog-launch-code';
const launchHeaderPattern = /^[A-Za-z0-9._-]+$/u;
const responseHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  Connection: 'close',
} as const;
const denialHeaders = { ...responseHeaders, 'Content-Length': '0' } as const;

type FrameValidator = Pick<DialogEmbedUseCase, 'validateFrameBinding'>;

function readLaunchCode(request: IncomingMessage): string | undefined {
  if (request.rawHeaders.length !== 4) return undefined;
  const headers = request.headersDistinct;
  const hosts = headers['host'];
  const codes = headers[launchHeader];
  if (hosts?.length !== 1 || hosts[0] !== privateHost) {
    return undefined;
  }
  if (codes?.length !== 1) return undefined;
  const code = MessageBoxDialogExchangeRequest.shape.code.safeParse(codes[0]);
  if (code.success && launchHeaderPattern.test(code.data)) return code.data;
  return undefined;
}

async function bindingHeaders(
  validator: FrameValidator,
  code: string,
): Promise<Record<string, string> | undefined> {
  try {
    const binding = await validator.validateFrameBinding(code);
    const origin = MessageBoxIntegrationOrigin.safeParse(binding.parentOrigin);
    const reference = MessageBoxDialogExchangeRequest.shape.reference.safeParse(binding.reference);
    if (
      origin.success &&
      new URL(origin.data).origin === origin.data &&
      reference.success &&
      reference.data === binding.reference
    ) {
      const headers = {
        'X-Dialog-Parent-Origin': origin.data,
        'X-Dialog-Launch-Reference': reference.data,
      };
      if (binding.correlation === undefined) return headers;
      const projection = MessageBoxDialogSdkFrameMetadataV1.safeParse(binding);
      if (!projection.success) return undefined;
      const serialized = JSON.stringify(projection.data);
      if (Buffer.byteLength(serialized) > 512) return undefined;
      return {
        ...headers,
        'X-Dialog-Sdk-Generation': String(projection.data.correlation.generation),
        'X-Dialog-Sdk-Projection': serialized,
      };
    }
  } catch {
    // The private wire response is independent of owning errors and request data.
    return undefined;
  }
  return undefined;
}

async function respond(
  request: IncomingMessage,
  response: ServerResponse,
  validator: FrameValidator,
): Promise<void> {
  if (request.url !== privatePath || (request.method !== 'GET' && request.method !== 'HEAD')) {
    response.writeHead(403, denialHeaders).end();
    return;
  }
  const code = readLaunchCode(request);
  const binding = code === undefined ? undefined : await bindingHeaders(validator, code);
  if (binding === undefined) {
    response.writeHead(403, denialHeaders).end();
    return;
  }
  response.writeHead(204, { ...responseHeaders, ...binding }).end();
}

export function createDialogFrameValidationServer(validator: FrameValidator): Server {
  const handle = (request: IncomingMessage, response: ServerResponse): void => {
    void respond(request, response, validator);
  };
  const server = createServer({ requireHostHeader: false }, handle);
  server.on('checkContinue', handle);
  server.on('checkExpectation', handle);
  server.on('clientError', (_error, socket) => {
    if (socket.writable) {
      socket.end(
        'HTTP/1.1 400 Bad Request\r\n' +
          'Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\n' +
          'Connection: close\r\nContent-Length: 0\r\n\r\n',
      );
    }
  });
  return server;
}
