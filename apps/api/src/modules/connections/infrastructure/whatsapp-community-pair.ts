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
  type WhatsAppCommunityTreeAccount,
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
import {
  epochSchema,
  hierarchyUrl,
  HierarchyTransportUnavailable,
  postHierarchy,
  readEpoch,
  type PrivateEndpoint,
} from './whatsapp-community-http.js';
import { PrivateWhatsAppCommunityTree } from './whatsapp-community-tree.js';

const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const pairSchema = epochSchema.extend({
  root_external_id: z.string(),
  child_external_id: z.string(),
  root_membership: z.literal('joined'),
  child_membership: z.literal('joined'),
  evidence: z.literal('exact_account_self'),
  generation: z.int().positive(),
  observed_at: z.iso.datetime({ offset: false }),
});
async function readPairEpoch(endpoint: PrivateEndpoint, nativeId: string, signal: AbortSignal) {
  const result = await readEpoch(endpoint, nativeId, signal);
  if (result === null) return null;
  if (typeof result === 'number') throw new HierarchyTransportUnavailable();
  return result;
}

async function readPair(
  endpoint: PrivateEndpoint,
  nativeId: string,
  runtimeEpoch: string,
  input: WhatsAppCommunityPairRequest,
) {
  const startedAt = Date.now();
  const { status, body } = await postHierarchy(
    endpoint,
    {
      operation: 'joined_pair',
      external_conversation_id: input.rootId,
      child_external_id: input.childId,
      runtime_epoch: runtimeEpoch,
    },
    input.signal,
  );
  if (status === 429 || status >= 500) throw new HierarchyTransportUnavailable();
  const pair = pairSchema.safeParse(body);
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
      (!isWhatsAppCommunityId(request.childId) &&
        !isWhatsAppCommunityId(request.childId, 'channel')) ||
      request.rootId === request.childId
    )
      return { status: 'denied' };
    try {
      const provenance = await this.observe(binding, request);
      return provenance ? { status: 'joined', provenance } : { status: 'denied' };
    } catch (error) {
      if (error instanceof HierarchyTransportUnavailable) return { status: 'unavailable' };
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
    const runtimeEpoch = await readPairEpoch(endpoint, nativeAccountId, signal);
    if (!runtimeEpoch || !(await stillAllowed())) return null;
    const pair = await readPair(endpoint, nativeAccountId, runtimeEpoch, request);
    if (!pair || !(await stillAllowed())) return null;
    if ((await readPairEpoch(endpoint, nativeAccountId, signal)) !== runtimeEpoch) return null;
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
    private readonly tree: PrivateWhatsAppCommunityTree,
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
    const account = await this.captureAccount(
      scope,
      await this.accounts.findCurrent(scope, accountId),
    );
    if (account?.resource.accountId !== accountId) return null;
    const { binding, resource, fingerprint, revision } = account;
    const readForOpen = (request: WhatsAppCommunityPairRequest) =>
      this.transport.readForOpen(binding, request);
    return Object.freeze({
      resource,
      fingerprint,
      revision,
      prepareRoot: (signal: AbortSignal) => this.tree.prepare(binding, fingerprint, signal),
      readForOpen,
      read: async (request: WhatsAppCommunityPairRequest) => {
        const result = await readForOpen(request);
        return result.status === 'joined' ? result.provenance : null;
      },
    });
  }

  override async captureTreeAccount(
    scope: TransactionScope,
    proof: unknown,
    accountId: string,
  ): Promise<WhatsAppCommunityTreeAccount | null> {
    const selected = await this.accounts.findAdministration(scope, proof, accountId);
    if (!selected?.enabled || selected.archived) return null;
    if (selected.provider !== 'whatsapp') return { status: 'unsupported' } as const;
    const account = await this.captureAccount(scope, selected);
    if (!account) return { status: 'unavailable' } as const;
    const { binding, resource, fingerprint, revision } = account;
    return Object.freeze({
      status: 'ready' as const,
      resource,
      revision,
      prepare: (signal: AbortSignal) => this.tree.prepare(binding, fingerprint, signal),
    });
  }

  private async captureAccount(scope: TransactionScope, account: ProviderAccount | null) {
    const binding = boundAccount(account);
    const accountId = account?.id;
    if (binding?.provider !== 'whatsapp' || accountId === undefined) return null;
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
    return { binding, resource, fingerprint, revision };
  }
}
