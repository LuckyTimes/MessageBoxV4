import { isDeepStrictEqual } from 'node:util';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';
import { ProviderOutboundRegistration } from '../application/provider-outbound-registration.js';
import type { NativeRoute, SendOperation } from '../domain/provider-outbound.js';
import {
  MaxOutboundBackend,
  MaxOutboundRuntime,
  type MaxSendRequest,
} from './max-adapter-adapter.js';
import { PlatformConnectorRuntime } from './platform-connector-runtime.js';

const epoch = z.string().regex(/^[a-f0-9]{32}$/u);
const responseScope = z.object({ nativeAccountId: z.string(), runtimeEpoch: epoch });
const privateLedger = z.object({
  runtimeEpoch: epoch,
  dispatchAdmissionId: z.uuid(),
});

async function readJson(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) return undefined;
  const buffer = new Uint8Array(8192);
  let length = 0;
  try {
    if (!response.ok || !response.headers.get('content-type')?.startsWith('application/json'))
      return undefined;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      const bytes: unknown = part.value;
      if (!(bytes instanceof Uint8Array) || length + bytes.length > buffer.length) return undefined;
      buffer.set(bytes, length);
      length += bytes.length;
    }
    const value: unknown = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)),
    );
    return value;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

function executionScope(route: NativeRoute) {
  return {
    tenantId: route.tenantId,
    accountId: route.accountId,
    nativeAccountId: route.nativeAccountId,
    nativeIdentityFingerprint: route.nativeIdentityFingerprint,
    accountGeneration: route.accountGeneration,
    configVersion: route.configVersion,
    resourceRevision: route.resourceRevision,
  };
}

type Request = Readonly<{ path: string; body?: object; version?: number }>;

@Injectable()
export class HttpMaxOutboundRuntime extends MaxOutboundRuntime {
  constructor(private readonly connectors: PlatformConnectorRuntime) {
    super();
  }

  async readReadiness(
    route: NativeRoute,
    operation: SendOperation,
    signal: AbortSignal,
  ): Promise<unknown> {
    const reply = await this.request(route, { path: 'ready' }, signal);
    const parsed = responseScope.safeParse(reply?.body);
    if (!reply || !parsed.success || parsed.data.nativeAccountId !== route.nativeAccountId)
      return undefined;
    return {
      ...executionScope(route),
      operation,
      kind: 'ready',
      runtimeEpoch: String(reply.version) + ':' + parsed.data.runtimeEpoch,
    };
  }

  async readChat(route: NativeRoute, chat: string, signal: AbortSignal): Promise<unknown> {
    const reply = await this.request(route, { path: 'target', body: { chat } }, signal);
    const parsed = responseScope
      .extend({ ownUserId: z.string(), chats: z.array(z.unknown()) })
      .safeParse(reply?.body);
    if (!reply || !parsed.success || parsed.data.nativeAccountId !== route.nativeAccountId)
      return undefined;
    return {
      ...executionScope(route),
      chats: parsed.data.chats,
      ownUserId: parsed.data.ownUserId,
      runtimeEpoch: String(reply.version) + ':' + parsed.data.runtimeEpoch,
    };
  }

  async sendOnce(route: NativeRoute, input: MaxSendRequest, signal: AbortSignal): Promise<unknown> {
    const [version, stamp] = input.expectedRuntimeEpoch.split(':');
    if (!version || !stamp || !epoch.safeParse(stamp).success) return undefined;
    const reply = await this.request(
      route,
      {
        path: 'send-once',
        version: Number(version),
        body: { ...input, expectedRuntimeEpoch: stamp },
      },
      signal,
    );
    const parsed = privateLedger.safeParse(reply?.body);
    if (
      !parsed.success ||
      parsed.data.runtimeEpoch !== stamp ||
      parsed.data.dispatchAdmissionId !== input.dispatchAdmissionId
    )
      return undefined;
    return reply?.body;
  }

  async readByKey(route: NativeRoute, key: string, signal: AbortSignal): Promise<unknown> {
    const reply = await this.request(route, { path: 'by-key/' + encodeURIComponent(key) }, signal);
    if (reply?.status === 404) return null;
    return privateLedger.safeParse(reply?.body).success ? reply?.body : undefined;
  }

  private async request(route: NativeRoute, input: Request, signal: AbortSignal) {
    const { nativeAccountId, privateCredentialRef } = route;
    if (
      route.provider !== 'max' ||
      !privateCredentialRef ||
      !z.uuid().safeParse(nativeAccountId).success
    )
      return undefined;
    const binding = { ...route, privateCredentialRef };
    const selected = await this.connectors.resolve(binding, signal);
    if (!selected || (input.version !== undefined && selected.selectionVersion !== input.version))
      return undefined;
    const url = new URL(
      '/v1/accounts/' + encodeURIComponent(nativeAccountId) + '/outbound/v1/' + input.path,
      selected.connector.origin,
    );
    const response = await fetch(url, {
      method: input.body ? 'POST' : 'GET',
      redirect: 'error',
      signal,
      headers: {
        Authorization: 'Bearer ' + selected.connector.serviceCredential,
        'Content-Type': 'application/json',
      },
      ...(input.body ? { body: JSON.stringify(input.body) } : {}),
    });
    const body = await readJson(response);
    const current = await this.connectors.resolve(binding, signal);
    return isDeepStrictEqual(selected, current)
      ? { body, status: response.status, version: selected.selectionVersion }
      : undefined;
  }
}

@Injectable()
export class StockMaxOutbound implements OnModuleInit {
  constructor(
    private readonly registration: ProviderOutboundRegistration,
    private readonly runtime: HttpMaxOutboundRuntime,
  ) {}

  onModuleInit(): void {
    this.registration.register(new MaxOutboundBackend(this.runtime));
  }
}
