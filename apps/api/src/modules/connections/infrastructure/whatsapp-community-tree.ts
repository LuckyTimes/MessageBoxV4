import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { readWhatsAppCommunitySupport } from '../application/whatsapp-community-observation.js';
import type { WhatsAppCommunityTreePreparation } from '../application/whatsapp-community-observation.facade.js';
import { ProviderPort, type ServerBoundAccount } from '../domain/provider-contract.js';
import { communityUnavailable, type WhatsAppCommunityTarget } from '../domain/whatsapp-adapter.js';
import {
  PlatformConnectorRuntime,
  type BoundPlatformConnector,
} from './platform-connector-runtime.js';
import {
  epochSchema,
  hierarchyUrl,
  postHierarchy,
  readEpoch,
  type PrivateEndpoint,
} from './whatsapp-community-http.js';
import {
  VerifiedWhatsAppCommunityObserver,
  type WhatsAppCommunityRuntime,
} from './whatsapp-community-observer.js';

const observerId = 'whatsapp-private-tree-v1';
const readBudgetMs = 5000;
const maxTreeBytes = 2 * 1024 * 1024;
const envelope = epochSchema.extend({
  generation: z.int().positive(),
  observed_at: z.iso.datetime(),
  tree: z.unknown(),
});

type NativeRead = Parameters<WhatsAppCommunityRuntime['observe']>[0];
type TreeRoute = WhatsAppCommunityTarget['route'];
type Endpoint = PrivateEndpoint & Readonly<{ route: TreeRoute }>;

function readRoute(binding: ServerBoundAccount, nativeIdentityFingerprint: string): TreeRoute {
  const { connectorId, companyId, nativeAccountId, profile } = binding;
  const { tenantId, accountId, accountGeneration, configVersion, resourceRevision } = binding;
  return Object.freeze({
    tenantId,
    accountId,
    accountGeneration,
    configVersion,
    resourceRevision,
    provider: 'whatsapp',
    connectorId,
    companyId,
    nativeAccountId,
    profile,
    nativeIdentityFingerprint,
  });
}

async function nativeTree(endpoint: Endpoint, selection: NativeRead, signal: AbortSignal) {
  const { target, runtimeEpoch, observationId } = selection;
  const started = Date.now();
  const response = await postHierarchy(
    endpoint,
    {
      operation: 'tree',
      external_conversation_id: target.rootId,
      runtime_epoch: runtimeEpoch,
    },
    signal,
    maxTreeBytes,
  );
  if (response.status !== 200)
    return {
      failure:
        response.status === 403 ? ('not_joined' as const) : ('provider_unavailable' as const),
    };
  const packet = envelope.safeParse(response.body);
  if (!packet.success) return { report: null };
  const {
    account_id: accountId,
    generation,
    observed_at: observedAt,
    runtime_epoch: returnedEpoch,
    tree,
  } = packet.data;
  const observed = Date.parse(observedAt);
  if (
    accountId !== endpoint.route.nativeAccountId ||
    returnedEpoch !== runtimeEpoch ||
    !Number.isFinite(observed) ||
    observed < started - 1000 ||
    observed > Date.now() + 1000
  )
    return { report: null };
  return {
    report: {
      schemaVersion: 1,
      target,
      observerId,
      observationId,
      runtimeEpoch,
      observationRevision: generation,
      tree,
    },
  };
}

async function observe(
  endpoint: Endpoint,
  target: WhatsAppCommunityTarget,
  expectedEpoch: string,
  signal: AbortSignal,
) {
  let failure: 'not_joined' | 'provider_unavailable' | undefined;
  const runtime: WhatsAppCommunityRuntime = {
    observerId,
    async current(_route, active) {
      const current = await readEpoch(endpoint, endpoint.route.nativeAccountId, active);
      return current === expectedEpoch
        ? { route: endpoint.route, observerId, runtimeEpoch: current }
        : null;
    },
    async observe(selection, active) {
      const result = await nativeTree(endpoint, selection, active);
      failure = result.failure;
      return result.report;
    },
  };
  const result = await new VerifiedWhatsAppCommunityObserver(runtime).observe(target, signal);
  return failure ? communityUnavailable(failure) : result;
}

@Injectable()
export class PrivateWhatsAppCommunityTree {
  constructor(
    private readonly connectors: PlatformConnectorRuntime,
    private readonly capabilities: ProviderPort,
  ) {}

  async prepare(
    binding: ServerBoundAccount,
    fingerprint: string,
    signal: AbortSignal,
  ): Promise<WhatsAppCommunityTreePreparation> {
    const active = AbortSignal.any([signal, AbortSignal.timeout(readBudgetMs)]);
    try {
      const selected = await this.connectors.resolve(binding, active);
      const url = selected && hierarchyUrl(selected.connector.origin, binding.nativeAccountId);
      if (!selected || !url) return communityUnavailable('provider_unavailable');
      const support = await readWhatsAppCommunitySupport(this.capabilities, binding, active);
      if (support !== true) return support;
      const endpoint = {
        url,
        credential: selected.connector.serviceCredential,
        route: readRoute(binding, fingerprint),
      };
      return await this.bind(binding, selected, endpoint, active);
    } catch {
      return communityUnavailable(signal.aborted ? 'cancelled' : 'provider_unavailable');
    }
  }

  private async bind(
    binding: ServerBoundAccount,
    selected: BoundPlatformConnector,
    endpoint: Endpoint,
    signal: AbortSignal,
  ): Promise<WhatsAppCommunityTreePreparation> {
    const runtimeEpoch = await readEpoch(endpoint, binding.nativeAccountId, signal);
    if (typeof runtimeEpoch !== 'string' || !(await this.sameConnector(binding, selected, signal)))
      return communityUnavailable('provider_unavailable');
    return Object.freeze({
      status: 'ready' as const,
      runtimeEpoch,
      observe: (root, active) =>
        observe(
          endpoint,
          { ...root, route: endpoint.route },
          runtimeEpoch,
          AbortSignal.any([active, AbortSignal.timeout(readBudgetMs)]),
        ),
      isCurrent: async (requestSignal) => {
        const active = AbortSignal.any([requestSignal, AbortSignal.timeout(readBudgetMs)]);
        try {
          return (
            (await readEpoch(endpoint, binding.nativeAccountId, active)) === runtimeEpoch &&
            (await this.sameConnector(binding, selected, active))
          );
        } catch {
          return false;
        }
      },
    } satisfies Extract<WhatsAppCommunityTreePreparation, { status: 'ready' }>);
  }

  private async sameConnector(
    binding: ServerBoundAccount,
    selected: BoundPlatformConnector,
    signal: AbortSignal,
  ) {
    const current = await this.connectors.resolve(binding, signal);
    return (
      !signal.aborted &&
      current?.selectionVersion === selected.selectionVersion &&
      current.connector.origin === selected.connector.origin
    );
  }
}
