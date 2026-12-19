import { Injectable } from '@nestjs/common';
import { MessageBoxUuid } from '@app/contracts';
import { WebSocket } from 'ws';
import { z } from 'zod';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { ConnectionFacade } from '../application/provider-accounts.js';
import {
  NativeCallConnector,
  NativeCallUnsupported,
  type AccountCallConnector,
  type NativeCallHeaders,
  type NativeCallOwner,
} from '../application/native-call-connector.js';
import type { NativeAccountBinding, ProviderAccount } from '../domain/provider-accounts.js';
import {
  PlatformConnectorRuntime,
  type BoundPlatformConnector,
} from './platform-connector-runtime.js';

class NativeCallUnavailable extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Call connector is unavailable.');
  }
}

type PrepareInput = [...Parameters<AccountCallConnector['prepare']>, ...unknown[]];
const nativePeer = z.string().min(1).max(1024);
const call = z.object({
  id: MessageBoxUuid,
  account_id: MessageBoxUuid,
  external_conversation_id: nativePeer,
  direction: z.enum(['inbound', 'outbound']),
  state: z.enum(['prepared', 'ringing', 'connecting', 'active', 'ended', 'failed']),
  generation: z.string().min(1).max(128),
  revision: z.number().int().positive(),
  media_ready: z.boolean(),
});
const callList = z.object({
  calls: z.array(call).max(100),
  capability: z.object({
    supported: z.boolean(),
    incoming: z.boolean().optional(),
    outgoing: z.boolean().optional(),
  }),
});
const mutationReply = z.object({ call });
const details = z.object({
  call,
  owner: z
    .object({ company_id: z.string(), operator_id: z.string(), session_hash: z.string() })
    .nullable(),
});

const unsupportedCall = z.object({ code: z.literal('unsupported_call') });

async function responseBody(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new NativeCallUnavailable();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    if (response.status !== 200 && response.status !== 422) throw new NativeCallUnavailable();
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      const bytes: unknown = part.value;
      if (!(bytes instanceof Uint8Array)) throw new NativeCallUnavailable();
      size += bytes.byteLength;
      if (size > 128 * 1024) throw new NativeCallUnavailable();
      chunks.push(bytes);
    }
    const value: unknown = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)),
    );
    return acceptedBody(response.status, value);
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

function acceptedBody(status: number, value: unknown): unknown {
  if (status === 200) return value;
  if (unsupportedCall.safeParse(value).success) throw new NativeCallUnsupported();
  throw new NativeCallUnavailable();
}

function openSocket(url: URL, headers: NativeCallHeaders, signal: AbortSignal): Promise<WebSocket> {
  signal.throwIfAborted();
  const ws = new WebSocket(url, {
    headers: {
      Origin: headers.Origin,
      'X-Call-Attestation': headers['X-Call-Attestation'],
      'X-Call-Signature': headers['X-Call-Signature'],
    },
    perMessageDeflate: false,
    followRedirects: false,
    maxPayload: 1920,
    handshakeTimeout: 1800,
  });
  return new Promise((resolve, reject) => {
    const abort = () => {
      ws.terminate();
    };
    const detach = () => {
      signal.removeEventListener('abort', abort);
    };
    ws.once('error', () => {
      detach();
      reject(new NativeCallUnavailable());
    });
    ws.once('open', () => {
      detach();
      resolve(ws);
    });
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
  });
}

type SelectedAccount = Readonly<{
  account: ProviderAccount;
  binding: NativeAccountBinding;
  selected: BoundPlatformConnector;
}>;
type Recheck = (signal: AbortSignal) => Promise<void>;
const nativeActions = z.enum(['claim', 'lease', 'start', 'answer', 'hangup', 'reject']);

function nativeRequest(
  url: URL,
  credential: string,
  signal: AbortSignal,
  body?: object,
): Promise<unknown> {
  return fetch(url, {
    method: body ? 'POST' : 'GET',
    redirect: 'error',
    signal,
    headers: {
      authorization: 'Bearer ' + credential,
      ...(body && { 'content-type': 'application/json' }),
    },
    ...(body && { body: JSON.stringify(body) }),
  })
    .then(responseBody)
    .catch((error: unknown) => {
      if (error instanceof NativeCallUnsupported) throw error;
      throw new NativeCallUnavailable();
    });
}

function requireReply(raw: unknown, accountId: string, callId?: string, peer?: string): unknown {
  const result = mutationReply.safeParse(raw);
  if (!result.success || result.data.call.account_id !== accountId)
    throw new NativeCallUnavailable();
  if (callId && result.data.call.id !== callId) throw new NativeCallUnavailable();
  if (
    peer &&
    (result.data.call.external_conversation_id !== peer ||
      result.data.call.direction !== 'outbound')
  )
    throw new NativeCallUnavailable();
  return raw;
}
function requireOwner(value: NativeCallOwner, companyId: string): NativeCallOwner {
  if (value.company_id !== companyId) throw new NativeCallUnavailable();
  return value;
}

function listForAccount(raw: unknown, accountId: string): z.infer<typeof callList> {
  const result = callList.safeParse(raw);
  if (!result.success || result.data.calls.some((item) => item.account_id !== accountId))
    throw new NativeCallUnavailable();
  return result.data;
}

function readForAccount(raw: unknown, accountId: string, id: string): z.infer<typeof details> {
  const result = details.safeParse(raw);
  if (!result.success || result.data.call.account_id !== accountId || result.data.call.id !== id)
    throw new NativeCallUnavailable();
  return result.data;
}

function boundRoute(input: SelectedAccount, recheck: Recheck): AccountCallConnector {
  const { account, binding, selected } = input;
  const { origin, serviceCredential } = selected.connector;
  const { nativeAccountId, companyId } = binding;
  const root = '/v1/accounts/' + nativeAccountId + '/calls';
  const request = async (suffix: string, signal: AbortSignal, body?: object) => {
    await recheck(signal);
    return nativeRequest(new URL(root + suffix, origin), serviceCredential, signal, body);
  };
  return {
    account,
    nativeAccountId,
    companyId,
    serviceCredential,
    selectionVersion: selected.selectionVersion,
    list: async (signal) => listForAccount(await request('', signal), nativeAccountId),
    read: async (id, signal) =>
      readForAccount(await request('/' + MessageBoxUuid.parse(id), signal), nativeAccountId, id),
    prepare: async (...args: PrepareInput) => {
      const [peer, key, owner, signal] = args;
      // A native audio reservation must never silently discard video options.
      if (args.length !== 4 || !nativePeer.safeParse(peer).success)
        throw new NativeCallUnsupported();
      return requireReply(
        await request('/prepare', signal, {
          owner: requireOwner(owner, companyId),
          external_conversation_id: peer,
          idempotency_key: key,
        }),
        nativeAccountId,
        undefined,
        peer,
      );
    },
    action: async (id, action, owner, signal) =>
      requireReply(
        await request('/' + MessageBoxUuid.parse(id) + '/' + nativeActions.parse(action), signal, {
          owner: requireOwner(owner, companyId),
        }),
        nativeAccountId,
        id,
      ),
    connect: async (id, headers, signal) => {
      const url = new URL('/calls/media/' + MessageBoxUuid.parse(id), origin);
      await recheck(signal);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      return openSocket(url, headers, signal);
    },
  };
}

function bindingFor(
  account: ProviderAccount,
  tenantId: string,
  accountId: string,
): NativeAccountBinding {
  const binding = account.nativeBinding;
  if (
    !binding ||
    account.tenantId !== tenantId ||
    account.id !== accountId ||
    !account.enabled ||
    account.archived ||
    account.nativeConnected !== true ||
    !MessageBoxUuid.safeParse(binding.nativeAccountId).success
  )
    throw new NativeCallUnavailable();
  return binding;
}

@Injectable()
export class CurrentNativeCallConnector extends NativeCallConnector {
  constructor(
    private readonly accounts: ConnectionFacade,
    private readonly runtime: PlatformConnectorRuntime,
  ) {
    super();
  }
  async open(
    scope: TransactionScope,
    accountId: string,
    signal: AbortSignal,
  ): Promise<AccountCallConnector> {
    const account = await this.accounts.findCurrent(scope, accountId);
    if (!account) throw new NativeCallUnavailable();
    const binding = bindingFor(account, scope.tenantId, accountId);
    const key = {
      ...binding,
      provider: account.provider,
      privateCredentialRef: binding.credentialRef,
    };
    const selected = await this.runtime.resolve(key, signal);
    if (!selected) throw new NativeCallUnavailable();
    return boundRoute({ account, binding, selected }, async (abort) => {
      const next = await this.runtime.resolve(key, abort);
      abort.throwIfAborted();
      if (
        next?.connector !== selected.connector ||
        next.selectionVersion !== selected.selectionVersion
      )
        throw new NativeCallUnavailable();
    });
  }
}
