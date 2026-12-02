import { randomUUID } from 'node:crypto';
import {
  Server,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import type { Duplex } from 'node:stream';
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { AbstractHttpAdapter, HttpAdapterHost } from '@nestjs/core';
import { MessageBoxCallMediaTicket, MessageBoxUuid } from '@app/contracts';
import { WebSocketServer } from 'ws';
import { mapHttpError } from '#platform/http/errors';
import { CallMediaIngress, type CallMediaBrowserLeg } from '../application/call-media-ingress.js';
import { CallUnavailableError } from '../domain/call-control.js';
import { pcmFrameBytes } from '../call-media-websocket.js';
import { callMediaHeaders } from './call-media.controller.js';
import { browserMediaLeg } from './call-media-websocket.js';

const protocol = 'mb-call-media-v1';
const offeredCredential = /^(mb-call-media|mb-embed-media)\.([^., ]+)$/;
const pathPattern = /^\/api\/v1\/calls\/([^/?]*)\/media\/ws$/;
const upgradePath = /^\/api\/v1\/calls\/[^/?]*\/media\/ws(?:[?#]|$)/;
const controlPath = /^\/api\/v1\/calls\/media\/(?:ticket|renew)\/?(?:[?]|$)/i;
const singletonHeaders = [
  'origin',
  'host',
  'upgrade',
  'connection',
  'sec-websocket-key',
  'sec-websocket-version',
  'sec-websocket-protocol',
  'cookie',
] as const;

@Injectable()
export class CallMediaUpgradeListener implements OnApplicationBootstrap, OnModuleDestroy {
  private server?: Server;
  private pending = 0;
  private readonly sockets = new WebSocketServer({
    noServer: true,
    clientTracking: true,
    maxPayload: pcmFrameBytes,
    perMessageDeflate: false,
    handleProtocols: (offered) => (offered.has(protocol) ? protocol : false),
  });

  constructor(
    private readonly http: HttpAdapterHost,
    private readonly media: CallMediaIngress,
  ) {}

  onApplicationBootstrap(): void {
    const adapter: unknown = this.http.httpAdapter;
    if (!(adapter instanceof AbstractHttpAdapter)) return;
    const server: unknown = adapter.getHttpServer();
    if (!(server instanceof Server)) return;
    this.server = server;
    server.on('upgrade', this.onUpgrade);
    server.prependListener('request', this.onRequest);
  }

  onModuleDestroy(): void {
    this.server?.off('upgrade', this.onUpgrade);
    this.server?.off('request', this.onRequest);
    for (const socket of this.sockets.clients) socket.terminate();
    this.sockets.close();
  }

  private readonly onRequest = (request: IncomingMessage, response: ServerResponse): void => {
    if (controlPath.test(request.url ?? '')) response.setHeader('Cache-Control', 'no-store');
  };

  private readonly onUpgrade = (request: IncomingMessage, socket: Duplex, head: Buffer): void => {
    if (!upgradePath.test(request.url ?? '')) {
      if (this.server?.listenerCount('upgrade') === 1) socket.destroy();
      return;
    }
    socket.pause();
    const closed = new AbortController();
    const abort = () => {
      closed.abort();
    };
    socket.once('close', abort);
    socket.once('error', abort);
    const signal = AbortSignal.any([closed.signal, AbortSignal.timeout(2500)]);
    void this.upgrade(request, socket, head, signal).finally(() => {
      socket.off('close', abort);
      socket.off('error', abort);
    });
  };

  private async upgrade(
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    signal: AbortSignal,
  ): Promise<void> {
    const state = { accepted: false };
    if (this.pending >= 64) {
      refuse(socket, new CallUnavailableError());
      return;
    }
    this.pending += 1;
    try {
      const { callId, ticket, embed } = parseUpgrade(request, head);
      if (embed) throw new UnauthorizedException();
      await this.media.upgrade({
        callId,
        ticket,
        headers: callMediaHeaders(request),
        signal,
        accept: () => {
          const leg = this.accept(request, socket, head);
          state.accepted = true;
          return leg;
        },
      });
    } catch (error) {
      if (!state.accepted) refuse(socket, signal.aborted ? new CallUnavailableError() : error);
    } finally {
      this.pending -= 1;
    }
  }

  private accept(request: IncomingMessage, socket: Duplex, head: Buffer): CallMediaBrowserLeg {
    let leg: CallMediaBrowserLeg | undefined;
    replaceUpgradeHeaders(request);
    this.sockets.handleUpgrade(request, socket, head, (ws) => {
      leg = browserMediaLeg(ws);
    });
    if (leg === undefined) throw new CallUnavailableError();
    socket.resume();
    return leg;
  }
}

function replaceUpgradeHeaders(request: IncomingMessage): void {
  const essential = ['host', 'upgrade', 'connection', 'sec-websocket-key', 'sec-websocket-version'];
  const headers = essential.flatMap((name) => {
    const value = request.headers[name];
    return typeof value === 'string' ? [[name, value]] : [];
  });
  headers.push(['sec-websocket-protocol', protocol]);
  const clean: IncomingHttpHeaders = {};
  for (const [name, value] of headers) {
    if (name !== undefined && value !== undefined) clean[name] = value;
  }
  request.headers = clean;
  request.rawHeaders.splice(0, request.rawHeaders.length, ...headers.flat());
  request.headersDistinct['sec-websocket-protocol'] = [protocol];
  delete request.headersDistinct['cookie'];
  delete request.headersDistinct['origin'];
  delete request.headersDistinct['x-csrf-token'];
}

function parseUpgrade(request: IncomingMessage, head: Buffer) {
  const callId = MessageBoxUuid.safeParse(pathPattern.exec(request.url ?? '')?.[1]);
  if (!callId.success || head.length > pcmFrameBytes + 14 || hasInvalidHeaders(request))
    throw new BadRequestException();
  const offer = parseProtocols(request.headersDistinct['sec-websocket-protocol']?.[0]);
  return { callId: callId.data, ...offer };
}

function parseProtocols(header: string | undefined) {
  const offered = header?.split(',').map((token) => token.trim());
  if (offered?.length !== 2 || offered.filter((value) => value === protocol).length !== 1)
    throw new BadRequestException();
  const credential = offeredCredential.exec(offered.find((value) => value !== protocol) ?? '');
  const ticket = MessageBoxCallMediaTicket.safeParse(credential?.[2]);
  if (!ticket.success) throw new BadRequestException();
  return { ticket: ticket.data, embed: credential?.[1] === 'mb-embed-media' };
}

function hasInvalidHeaders(request: IncomingMessage): boolean {
  const headers = request.headersDistinct;
  return (
    request.method !== 'GET' ||
    request.httpVersion !== '1.1' ||
    singletonHeaders.some((name) => (headers[name]?.length ?? 0) > 1) ||
    headers['authorization'] !== undefined ||
    !hasUpgradeTransportHeaders(headers)
  );
}

function hasUpgradeTransportHeaders(headers: IncomingMessage['headersDistinct']): boolean {
  return (
    Object.hasOwn(headers, 'host') &&
    headers['upgrade']?.[0]?.toLowerCase() === 'websocket' &&
    acceptsConnectionHeader(headers['connection']?.[0]) &&
    headers['sec-websocket-version']?.[0] === '13' &&
    canonicalWebSocketKey(headers['sec-websocket-key']?.[0])
  );
}

function acceptsConnectionHeader(header: string | undefined): boolean {
  return (
    header
      ?.toLowerCase()
      .split(',')
      .some((value) => value.trim() === 'upgrade') === true
  );
}

function canonicalWebSocketKey(key: string | undefined): boolean {
  if (key?.length !== 24) return false;
  const decoded = Buffer.from(key, 'base64');
  return decoded.length === 16 && decoded.toString('base64') === key;
}

function refuse(socket: Duplex, error: unknown): void {
  if (socket.destroyed || !socket.writable) return;
  const { status, body } = mapHttpError(error, randomUUID());
  const json = JSON.stringify(body);
  socket.once('error', () => socket.destroy());
  socket.end(
    'HTTP/1.1 ' +
      String(status) +
      ' Request rejected\r\nConnection: close\r\nCache-Control: no-store\r\n' +
      'Content-Type: application/json\r\nContent-Length: ' +
      String(Buffer.byteLength(json)) +
      '\r\n\r\n' +
      json,
  );
}
