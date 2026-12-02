import type { NativeAccountBinding } from '../../src/modules/connections/domain/provider-accounts.js';
import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { ProviderCapabilityConnector } from '../../src/platform/config/env.schema.js';
import { rawCapabilities } from './provider-capabilities.fixture.js';

type Mode = 'ok' | 'outage' | 'malformed' | 'before_disconnect' | 'after_disconnect' | 'hold';
export interface Hold {
  readonly started: Promise<void>;
  mark(): void;
  closed: boolean;
  response?: ServerResponse;
}
function reply(response: ServerResponse): void {
  response.setHeader('Content-Type', 'application/json');
  response.end(
    JSON.stringify(
      rawCapabilities({
        incoming: { text: true },
        outgoing: { text: true },
        lifecycle_stop: true,
      }),
    ),
  );
}
export class ProviderCapabilityHttpServer {
  readonly methods: string[] = [];
  readonly modes = new Map<string, Mode>();
  readonly holds = new Map<string, Hold>();
  private readonly credential = randomUUID();
  private server: Server | undefined;
  private closing: Promise<void> | undefined;
  private origin = '';
  async start(): Promise<void> {
    const server = createServer((request, response) => {
      this.respond(request, response);
    });
    this.server = server;
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing synthetic address');
    this.origin = 'http://127.0.0.1:' + String(address.port);
  }
  binding(id: string, credentialRef = 'p3-reference'): NativeAccountBinding {
    return {
      connectorId: 'p3-connector',
      companyId: 'p3-company',
      nativeAccountId: id,
      credentialRef,
      profile: 'p3-profile',
    };
  }
  connectors(): readonly ProviderCapabilityConnector[] {
    return (['telegram', 'whatsapp', 'max'] as const).map((provider) => ({
      provider,
      connectorId: 'p3-connector',
      companyId: 'p3-company',
      credentialRef: 'p3-reference',
      profile: 'p3-profile',
      origin: this.origin,
      serviceCredential: this.credential,
    }));
  }
  private respond(request: IncomingMessage, response: ServerResponse): void {
    this.methods.push(request.method ?? '');
    if (request.headers.authorization !== 'Bearer ' + this.credential) {
      response.writeHead(401);
      response.end();
      return;
    }
    const id = request.url?.match(new RegExp('^/v1/accounts/([^/]+)/capabilities$'))?.[1];
    const mode = id === undefined ? undefined : this.modes.get(id);
    if (!mode || !id) {
      response.writeHead(404);
      response.end();
      return;
    }
    this.dispatch(mode, id, response);
  }
  private dispatch(mode: Mode, id: string, response: ServerResponse): void {
    if (mode === 'before_disconnect') {
      response.destroy();
      return;
    }
    if (mode === 'after_disconnect') {
      response.flushHeaders();
      response.write('{');
      setTimeout(() => {
        response.destroy();
      }, 20);
      return;
    }
    if (mode === 'outage') {
      response.writeHead(503);
      response.end();
      return;
    }
    if (mode === 'malformed') {
      response.end('{');
      return;
    }
    if (mode === 'hold') {
      this.arrived(id, response);
      return;
    }
    reply(response);
  }
  private arrived(id: string, response: ServerResponse): void {
    const hold = this.holds.get(id);
    if (!hold) throw new Error('Missing controlled hold');
    hold.response = response;
    response.once('close', () => {
      hold.closed = true;
    });
    hold.mark();
  }
  hold(id: string): Hold {
    let mark = (): void => {
      throw new Error('Hold not initialized');
    };
    const started = new Promise<void>((resolve) => {
      mark = resolve;
    });
    const hold: Hold = { started, mark, closed: false };
    this.holds.set(id, hold);
    this.modes.set(id, 'hold');
    return hold;
  }
  release(id: string): void {
    const response = this.holds.get(id)?.response;
    if (response && !response.destroyed) reply(response);
    this.modes.set(id, 'ok');
  }
  releaseAll(): void {
    for (const id of this.holds.keys()) this.release(id);
  }
  close(): Promise<void> {
    this.closing ??= this.stop();
    return this.closing;
  }
  private async stop(): Promise<void> {
    const server = this.server;
    if (!server) return;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
    this.server = undefined;
  }
}
