import { request, type IncomingMessage } from 'node:http';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type { ProviderCapabilityConnector } from '#platform/config/env.schema';
import type { RuntimeAllocation } from '../application/provider-account-lifecycle.js';
import type { ProviderInboundBackend } from '../application/provider-inbound.facade.js';
import { ProviderInboundUnavailableError, type InboundOrigin } from '../domain/provider-inbound.js';

const relayAddress = z.ipv4();
const journalPort = 8080;
const maxJournalBytes = 16 * 1024 * 1024;

export function assignedJournalOrigin(
  allocation: RuntimeAllocation,
  observation: readonly string[],
): string {
  const { route } = allocation;
  if (route.provider === 'telegram' && observation.length === 0)
    return `http://${route.tcp.address}:${route.tcp.port}`;

  // The host controller sends the live observation of the assigned Unix API relay.
  const [relay, address] = observation;
  const parsed = relayAddress.safeParse(address);
  if (
    route.provider === 'telegram' ||
    observation.length !== 2 ||
    relay !== route.socket.apiRelayId ||
    !parsed.success
  )
    throw new ProviderInboundUnavailableError();
  return `http://${parsed.data}:${journalPort}`;
}

async function readJson(response: IncomingMessage): Promise<unknown> {
  const contentType = response.headers['content-type']?.split(';', 1)[0]?.trim();
  if (response.statusCode !== 200 || contentType !== 'application/json') {
    response.destroy();
    throw new ProviderInboundUnavailableError();
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of response) {
    const bytes: unknown = chunk;
    if (!Buffer.isBuffer(bytes)) throw new ProviderInboundUnavailableError();
    size += bytes.length;
    if (size > maxJournalBytes) throw new ProviderInboundUnavailableError();
    chunks.push(bytes);
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
}

function requestJournal(
  target: Readonly<{ endpoint: string; credential: string }>,
  path: string,
  signal: AbortSignal,
  cursor?: string,
): Promise<IncomingMessage> {
  const body = cursor === undefined ? undefined : JSON.stringify({ cursor });
  return new Promise((resolve, reject) => {
    const outgoing = request(
      {
        hostname: new URL(target.endpoint).hostname,
        port: journalPort,
        path,
        method: body === undefined ? 'GET' : 'POST',
        agent: false,
        signal,
        headers: {
          authorization: 'Bearer ' + target.credential,
          ...(body === undefined
            ? {}
            : { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) }),
        },
      },
      resolve,
    );
    outgoing.once('error', reject);
    outgoing.end(body);
  });
}

type ResolveConnector = (
  origin: InboundOrigin,
  signal: AbortSignal,
) => Promise<ProviderCapabilityConnector>;

export class AssignedProviderJournalTransport implements ProviderInboundBackend {
  constructor(
    readonly provider: 'whatsapp' | 'max',
    private readonly endpoint: string,
    private readonly resolve: ResolveConnector,
  ) {}

  poll(origin: InboundOrigin, cursor: string | null, signal: AbortSignal): Promise<unknown> {
    const path = cursor === null ? 'events' : 'events?cursor=' + encodeURIComponent(cursor);
    return this.exchange(origin, path, signal);
  }

  acknowledge(origin: InboundOrigin, cursor: string, signal: AbortSignal): Promise<unknown> {
    return this.exchange(origin, 'events/ack', signal, cursor);
  }

  private async exchange(
    origin: InboundOrigin,
    path: string,
    signal: AbortSignal,
    cursor?: string,
  ) {
    const account = z.uuid().safeParse(origin.nativeAccountId);
    if (origin.provider !== this.provider || !account.success)
      throw new ProviderInboundUnavailableError();
    const connector = await this.resolve(origin, signal);
    signal.throwIfAborted();
    const resource = '/v1/accounts/' + account.data + '/' + path;
    const target = { endpoint: this.endpoint, credential: connector.serviceCredential };
    return requestJournal(target, resource, signal, cursor)
      .then(readJson)
      .finally(async () => {
        if (!isDeepStrictEqual(connector, await this.resolve(origin, signal)))
          throw new ProviderInboundUnavailableError();
        signal.throwIfAborted();
      });
  }
}
