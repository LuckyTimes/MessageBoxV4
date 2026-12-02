import { createHash, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ConnectionFacade } from '../application/provider-accounts.js';
import {
  HistoryAccountsFacade,
  type HistoryAccount,
} from '../application/history-accounts.facade.js';
import {
  WhatsAppCommunityObservationFacade,
  type WhatsAppCommunityPairAccount,
  type WhatsAppCommunityPairRequest,
  type WhatsAppCommunityPairResult,
  type WhatsAppCommunitySelection,
} from '../application/whatsapp-community-observation.facade.js';
import type { ProviderAccount } from '../domain/provider-accounts.js';
import type { ServerBoundAccount } from '../domain/provider-contract.js';
import {
  communityUnavailable,
  isWhatsAppCommunityId,
  type WhatsAppCommunityObservation,
} from '../domain/whatsapp-adapter.js';
import {
  PlatformConnectorRuntime,
  type BoundPlatformConnector,
} from './platform-connector-runtime.js';
import { parseServerBinding } from './provider-contract-adapter.js';

const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const epochSchema = z.strictObject({
  schema_version: z.literal(1),
  account_id: z.string(),
  runtime_epoch: digest,
});
const pairSchema = epochSchema.extend({
  root_external_id: z.string(),
  child_external_id: z.string(),
  root_membership: z.literal('joined'),
  child_membership: z.literal('joined'),
  evidence: z.literal('exact_account_self'),
  generation: z.int().positive(),
  observed_at: z.iso.datetime({ offset: false }),
});
type NativeOperation =
  | { operation: 'epoch' }
  | {
      operation: 'joined_pair';
      external_conversation_id: string;
      child_external_id: string;
      runtime_epoch: string;
    };
type PrivateEndpoint = Readonly<{ url: URL; credential: string }>;

function hierarchyUrl(origin: string, nativeId: string): URL | undefined {
  const path = '/v1/accounts/' + encodeURIComponent(nativeId) + '/conversation-hierarchy';
  const url = new URL(path, origin);
  return url.origin === origin && url.pathname === path ? url : undefined;
}

async function nativeResponse(response: Response): Promise<unknown> {
  const body = response.body;
  if (!body) return null;
  if (!/^application\/json(?:\s*;|$)/iu.test(response.headers.get('content-type') ?? '')) {
    await body.cancel().catch(() => undefined);
    return null;
  }
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const value: unknown = chunk.value;
      if (!(value instanceof Uint8Array)) return null;
      size += value.byteLength;
      if (size > 4096) return null;
      chunks.push(value);
    }
    try {
      const result: unknown = JSON.parse(
        new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)),
      );
      return result;
    } catch {
      return null;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

class PairTransportUnavailable extends Error {}

async function post(endpoint: PrivateEndpoint, request: NativeOperation, signal: AbortSignal) {
  const response = await fetch(endpoint.url, {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + endpoint.credential,
      'content-type': 'application/json',
    },
    body: JSON.stringify(request),
    cache: 'no-store',
    redirect: 'manual',
    signal,
  }).catch(() => {
    throw new PairTransportUnavailable();
  });
  if (response.status !== 200) {
    await response.body?.cancel().catch(() => undefined);
    if (response.status === 429 || response.status >= 500) throw new PairTransportUnavailable();
    return null;
  }
  return nativeResponse(response).catch(() => {
    throw new PairTransportUnavailable();
  });
}

async function readEpoch(endpoint: PrivateEndpoint, nativeId: string, signal: AbortSignal) {
  const epoch = epochSchema.safeParse(await post(endpoint, { operation: 'epoch' }, signal));
  return epoch.success && epoch.data.account_id === nativeId ? epoch.data.runtime_epoch : null;
}

async function readPair(
  endpoint: PrivateEndpoint,
  nativeId: string,
  runtimeEpoch: string,
  input: WhatsAppCommunityPairRequest,
) {
  const startedAt = Date.now();
  const pair = pairSchema.safeParse(
    await post(
      endpoint,
      {
        operation: 'joined_pair',
        external_conversation_id: input.rootId,
        child_external_id: input.childId,
        runtime_epoch: runtimeEpoch,
      },
      input.signal,
    ),
  );
  if (!pair.success) return null;
  const observed = pair.data;
  const observedAt = Date.parse(observed.observed_at);
  return observed.account_id === nativeId &&
    observed.runtime_epoch === runtimeEpoch &&
    observed.root_external_id === input.rootId &&
    observed.child_external_id === input.childId &&
    observedAt >= startedAt - 1000 &&
    observedAt <= Date.now() + 1000
    ? observed
    : null;
}

@Injectable()
export class PrivateWhatsAppCommunityPair {
  constructor(private readonly connectors: PlatformConnectorRuntime) {}

  async readForOpen(
    binding: ServerBoundAccount,
    request: WhatsAppCommunityPairRequest,
  ): Promise<WhatsAppCommunityPairResult> {
    if (
      !isWhatsAppCommunityId(request.rootId) ||
      !isWhatsAppCommunityId(request.childId) ||
      request.rootId === request.childId
    )
      return { status: 'denied' };
    try {
      const provenance = await this.observe(binding, request);
      return provenance ? { status: 'joined', provenance } : { status: 'denied' };
    } catch (error) {
      if (error instanceof PairTransportUnavailable) return { status: 'unavailable' };
      throw error;
    }
  }

  private async observe(binding: ServerBoundAccount, request: WhatsAppCommunityPairRequest) {
    const { nativeAccountId } = binding;
    const { signal, stillAllowed } = request;
    const selected = await this.connectors.resolve(binding, signal);
    if (!selected) return null;
    const url = hierarchyUrl(selected.connector.origin, nativeAccountId);
    if (!url || !(await stillAllowed())) return null;
    const endpoint = { url, credential: selected.connector.serviceCredential };
    const runtimeEpoch = await readEpoch(endpoint, nativeAccountId, signal);
    if (!runtimeEpoch || !(await stillAllowed())) return null;
    const pair = await readPair(endpoint, nativeAccountId, runtimeEpoch, request);
    if (!pair || !(await stillAllowed())) return null;
    if ((await readEpoch(endpoint, nativeAccountId, signal)) !== runtimeEpoch) return null;
    if (!(await this.confirm(binding, selected, request))) return null;
    return Object.freeze({
      observerId: 'whatsapp-private-joined-pair-v1',
      runtimeEpoch,
      observationId: randomUUID(),
      observationRevision: pair.generation,
    });
  }

  private async confirm(
    binding: ServerBoundAccount,
    selected: BoundPlatformConnector,
    { signal, stillAllowed }: WhatsAppCommunityPairRequest,
  ) {
    const current = await this.connectors.resolve(binding, signal);
    return (
      !signal.aborted &&
      current?.selectionVersion === selected.selectionVersion &&
      current.connector.origin === selected.connector.origin &&
      (await stillAllowed())
    );
  }
}

function boundAccount(account: ProviderAccount | null): ServerBoundAccount | undefined {
  if (
    !account?.enabled ||
    account.archived ||
    account.provider !== 'whatsapp' ||
    account.nativeConnected !== true ||
    !account.nativeBinding
  )
    return undefined;
  const { connectorId, companyId, nativeAccountId, credentialRef, profile } = account.nativeBinding;
  const { id, tenantId, accountGeneration, configVersion, resourceRevision, provider } = account;
  return parseServerBinding({
    tenantId,
    accountId: id,
    accountGeneration,
    configVersion,
    resourceRevision,
    provider,
    connectorId,
    companyId,
    nativeAccountId,
    privateCredentialRef: credentialRef,
    profile,
    connected: true,
    enabled: true,
  });
}

function currentNativeFingerprint(
  binding: ServerBoundAccount,
  history: HistoryAccount | undefined,
): string | null {
  if (
    history?.accountId !== binding.accountId ||
    history.provider !== binding.provider ||
    history.accountGeneration !== binding.accountGeneration ||
    history.configVersion !== binding.configVersion
  )
    return null;
  const fingerprint = digest.safeParse(history.nativeIdentityFingerprint);
  return fingerprint.success ? fingerprint.data : null;
}

@Injectable()
export class StockWhatsAppCommunityObservation extends WhatsAppCommunityObservationFacade {
  constructor(
    private readonly accounts: ConnectionFacade,
    private readonly histories: HistoryAccountsFacade,
    private readonly transport: PrivateWhatsAppCommunityPair,
  ) {
    super();
  }

  override observe(
    _selection: WhatsAppCommunitySelection,
    signal: AbortSignal,
  ): Promise<WhatsAppCommunityObservation> {
    // The pair endpoint supplies no exhausted tree and no tree capability.
    return Promise.resolve(
      communityUnavailable(signal.aborted ? 'cancelled' : 'authority_unavailable'),
    );
  }

  override async captureJoinedPairAccount(
    scope: TransactionScope,
    accountId: string,
  ): Promise<WhatsAppCommunityPairAccount | null> {
    const binding = boundAccount(await this.accounts.findCurrent(scope, accountId));
    if (binding?.provider !== 'whatsapp' || binding.accountId !== accountId) return null;
    const { tenantId, provider, accountGeneration, configVersion, resourceRevision } = binding;
    const resource = Object.freeze({
      tenantId,
      provider,
      accountId,
      accountGeneration,
      configVersion,
      resourceRevision,
    });
    const [history] = await this.histories.read(scope, { accountIds: [accountId] });
    const fingerprint = currentNativeFingerprint(binding, history);
    if (!fingerprint) return null;
    const revision = createHash('sha256')
      .update(JSON.stringify([binding, fingerprint]))
      .digest('hex');
    const readForOpen = (request: WhatsAppCommunityPairRequest) =>
      this.transport.readForOpen(binding, request);
    return Object.freeze({
      resource,
      fingerprint,
      revision,
      readForOpen,
      read: async (request: WhatsAppCommunityPairRequest) => {
        const result = await readForOpen(request);
        return result.status === 'joined' ? result.provenance : null;
      },
    });
  }
}
