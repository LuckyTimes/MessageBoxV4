import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import {
  NativeProviderDirectResolve,
  type NativeResolveInput,
  type ProviderDirectResolveRoute,
} from '../application/provider-direct-resolve.js';
import { PlatformConnectorRuntime } from './platform-connector-runtime.js';

const epoch = z.string().regex(/^[0-9a-f-]{32,36}$/u);
const context = {
  native_account_id: z.string(),
  address_kind: z.enum(['phone', 'username']),
  runtime_epoch: epoch,
};
const ready = z.strictObject({ ...context, status: z.literal('ready') });
const whatsappEpoch = z.string().regex(/^[0-9a-f]{64}$/u);
const whatsappReady = ready.extend({ runtime_epoch: whatsappEpoch });
const observation = { ...context, address: z.string() };
const peer = z.string().regex(/^-?[1-9][0-9]{0,21}$/u);
const resolveReply = z.discriminatedUnion('status', [
  z.strictObject({
    ...observation,
    status: z.literal('found'),
    identity: z.strictObject({ peer_id: peer, chat_id: peer.optional() }),
  }),
  z.strictObject({ ...observation, status: z.enum(['not_found', 'stale']) }),
]);
const phoneJid = z.string().regex(/^[1-9][0-9]{6,14}@s\.whatsapp\.net$/u);
const lidJid = z.string().regex(/^[0-9]{1,22}@lid$/u);
const whatsappPeer = { external_peer_id: z.union([phoneJid, lidJid]) };
const whatsappObservation = { ...observation, runtime_epoch: whatsappEpoch };
const whatsappReply = z.discriminatedUnion('status', [
  z.strictObject({
    ...whatsappObservation,
    status: z.literal('found'),
    identity: z.union([
      z.strictObject(whatsappPeer),
      z.strictObject({ ...whatsappPeer, pn_for_lid: phoneJid, lid_for_pn: lidJid }),
    ]),
  }),
  z.strictObject({ ...whatsappObservation, status: z.enum(['not_found', 'stale']) }),
]);
const numericPeerSchemas = { ready, reply: resolveReply };
const providerSchemas = {
  telegram: numericPeerSchemas,
  max: numericPeerSchemas,
  whatsapp: { ready: whatsappReady, reply: whatsappReply },
};
const unavailable = { status: 'unavailable' } as const;

type ResolveReply = z.infer<typeof resolveReply> | z.infer<typeof whatsappReply>;

async function responseJson(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) return undefined;
  const buffer = new Uint8Array(4096);
  let length = 0;
  try {
    if (
      response.status !== 200 ||
      !response.headers.get('content-type')?.startsWith('application/json')
    )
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

function bound(
  observation: { native_account_id: string; address_kind: string },
  route: ProviderDirectResolveRoute,
  kind: string,
): boolean {
  return (
    observation.native_account_id === route.nativeAccountId && observation.address_kind === kind
  );
}

@Injectable()
export class HttpNativeProviderDirectResolve extends NativeProviderDirectResolve {
  constructor(private readonly connectors: PlatformConnectorRuntime) {
    super();
  }

  supports(provider: ProviderDirectResolveRoute['account']['provider']): boolean {
    return Object.hasOwn(providerSchemas, provider);
  }

  async observe(
    route: ProviderDirectResolveRoute,
    kind: NativeResolveInput['address']['kind'],
    signal: AbortSignal,
  ): Promise<unknown> {
    const runtimeEpoch = await this.readEpoch(route, kind, signal);
    if (!runtimeEpoch) return null;
    return {
      route,
      addressKind: kind,
      readiness: 'ready',
      runtimeEpoch,
      resolve: true,
      startConversation: true,
    };
  }

  async lookup({ route, address, runtimeEpoch, signal }: NativeResolveInput): Promise<unknown> {
    const expected = { route, address, runtimeEpoch };
    const [version, stamp] = runtimeEpoch.split(':');
    if (!version || !stamp) return { ...expected, result: unavailable };
    const selectionVersion = Number(version);
    const raw = await this.request(
      route,
      {
        operation: 'lookup',
        address_kind: address.kind,
        address: address.value,
        runtime_epoch: stamp,
      },
      signal,
      selectionVersion,
    );
    const parsed = providerSchemas[route.account.provider].reply.safeParse(raw?.body);
    if (!parsed.success) return { ...expected, result: unavailable };
    const seen = parsed.data;
    const matched =
      bound(seen, route, address.kind) &&
      seen.address === address.value &&
      seen.runtime_epoch === stamp;
    if (!matched || seen.status === 'stale')
      return { ...expected, result: { status: 'invalid_observation' } };
    const current = await this.readEpoch(route, address.kind, signal, selectionVersion);
    if (current !== runtimeEpoch) return { ...expected, result: { status: 'invalid_observation' } };
    return { ...expected, result: this.result(seen, expected) };
  }

  private async readEpoch(
    route: ProviderDirectResolveRoute,
    kind: NativeResolveInput['address']['kind'],
    signal: AbortSignal,
    selectionVersion?: number,
  ): Promise<string | undefined> {
    const raw = await this.request(
      route,
      { operation: 'observe', address_kind: kind },
      signal,
      selectionVersion,
    );
    if (!raw) return undefined;
    const observed = providerSchemas[route.account.provider].ready.safeParse(raw.body);
    if (!observed.success || !bound(observed.data, route, kind)) return undefined;
    return String(raw.selectionVersion) + ':' + observed.data.runtime_epoch;
  }

  private result(
    reply: ResolveReply,
    { route, address, runtimeEpoch }: Omit<NativeResolveInput, 'signal'>,
  ): unknown {
    if (reply.status !== 'found') return { status: reply.status };
    const { account } = route;
    const { identity } = reply;
    const provider = account.provider;
    if ('external_peer_id' in identity) {
      if (provider !== 'whatsapp' || address.kind !== 'phone')
        return { status: 'invalid_observation' };
      const association =
        'pn_for_lid' in identity
          ? {
              account,
              runtimeEpoch,
              pn: address.value.slice(1) + '@s.whatsapp.net',
              lid: identity.lid_for_pn,
              pnForLid: identity.pn_for_lid,
              lidForPn: identity.lid_for_pn,
            }
          : undefined;
      return {
        status: 'found',
        kind: 'direct',
        account,
        runtimeEpoch,
        identity: { provider, jid: identity.external_peer_id, association },
      };
    }
    const { peer_id: peerId, chat_id: chatId } = identity;
    if (provider === 'telegram' && chatId === undefined)
      return {
        status: 'found',
        kind: 'direct',
        account,
        runtimeEpoch,
        identity: { provider, peerId },
      };
    if (provider === 'max' && chatId !== undefined)
      return {
        status: 'found',
        kind: 'direct',
        account,
        runtimeEpoch,
        identity: { provider, peerId, chatId },
      };
    return { status: 'invalid_observation' };
  }

  private async request(
    route: ProviderDirectResolveRoute,
    body: object,
    signal: AbortSignal,
    version?: number,
  ): Promise<{ body: unknown; selectionVersion: number } | undefined> {
    const { account, connectorId, companyId, profile, privateCredentialRef, nativeAccountId } =
      route;
    if (!privateCredentialRef || nativeAccountId === '.' || nativeAccountId === '..')
      return undefined;
    const binding = {
      provider: account.provider,
      connectorId,
      companyId,
      profile,
      privateCredentialRef,
    };
    const selected = await this.connectors.resolve(binding, signal);
    if (!selected || (version !== undefined && selected.selectionVersion !== version))
      return undefined;
    const url = new URL(
      '/v1/accounts/' + encodeURIComponent(nativeAccountId) + '/resolve',
      selected.connector.origin,
    );
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      signal,
      headers: {
        Authorization: 'Bearer ' + selected.connector.serviceCredential,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = await responseJson(response);
    const current = await this.connectors.resolve(binding, signal);
    return isDeepStrictEqual(selected, current)
      ? { body: data, selectionVersion: selected.selectionVersion }
      : undefined;
  }
}
