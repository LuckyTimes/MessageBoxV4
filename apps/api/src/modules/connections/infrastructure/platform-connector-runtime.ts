import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import {
  PlatformRuntimeInventorySource,
  runtimeAllocation,
  type RuntimeAccountIdentity,
  type RuntimeAllocation,
} from '../application/provider-account-lifecycle.js';
import { ProviderAccountUnavailableError } from '../domain/provider-accounts.js';
import type { RuntimeControllerTransactions } from './platform-runtime-inventory.js';
import { AppConfig } from '#platform/config/app-config';
import type { ProviderCapabilityConnector } from '#platform/config/env.schema';
import {
  PlatformConnectorControl,
  platformConnectorKey,
} from '#platform/database/platform-connector-control';
import {
  PlatformConnectorCatalog,
  type PlatformConnectorKey,
  type PlatformConnectorChoice,
} from '../application/platform-connector-configuration.js';
import type { ServerBoundAccount } from '../domain/provider-contract.js';
import { parseStoredConnectorSelection } from './platform-connector-store.js';

type ConnectorBinding = Pick<
  ServerBoundAccount,
  'provider' | 'connectorId' | 'companyId' | 'privateCredentialRef' | 'profile'
>;
export type BoundPlatformConnector = Readonly<{
  connector: ProviderCapabilityConnector;
  selectionVersion: number;
}>;

export function matchPrivateConnector(
  config: AppConfig,
  binding: ConnectorBinding,
): ProviderCapabilityConnector | undefined {
  return config.providerCapabilityConnectors.find(
    (entry) =>
      entry.provider === binding.provider &&
      entry.connectorId === binding.connectorId &&
      entry.companyId === binding.companyId &&
      entry.credentialRef === binding.privateCredentialRef &&
      entry.profile === binding.profile,
  );
}

@Injectable()
export class ConfiguredPlatformConnectorCatalog extends PlatformConnectorCatalog {
  constructor(private readonly config: AppConfig) {
    super();
  }

  choose(key: PlatformConnectorKey): PlatformConnectorChoice | undefined {
    const entries = this.config.providerCapabilityConnectors.filter(
      (entry) => entry.provider === key.provider && entry.connectorId === key.connectorId,
    );
    const endpoint = entries[0]?.origin;
    if (
      !endpoint ||
      endpoint.length > 2048 ||
      !URL.canParse(endpoint) ||
      new URL(endpoint).origin !== endpoint ||
      entries.some(({ origin }) => origin !== endpoint)
    )
      return undefined;
    const bindings = entries
      .map(({ companyId, credentialRef, profile }) =>
        JSON.stringify([companyId, credentialRef, profile]),
      )
      .sort();
    const digest = createHash('sha256')
      .update(JSON.stringify([key.provider, key.connectorId, endpoint, bindings]))
      .digest('hex');
    return Object.freeze({ endpoint, digest });
  }
}

@Injectable()
export class PlatformConnectorRuntime {
  constructor(
    private readonly config: AppConfig,
    private readonly catalog: PlatformConnectorCatalog,
    private readonly control: PlatformConnectorControl,
  ) {}

  async resolve(
    binding: ConnectorBinding,
    signal: AbortSignal,
  ): Promise<BoundPlatformConnector | undefined> {
    const connector = matchPrivateConnector(this.config, binding);
    if (!connector || signal.aborted) return undefined;
    const key = platformConnectorKey.safeParse({
      provider: binding.provider,
      connectorId: binding.connectorId,
    });
    if (!key.success) return { connector, selectionVersion: 0 };
    const rows = await this.control.readSelection(key.data, signal);
    signal.throwIfAborted();
    const selection = parseStoredConnectorSelection(rows);
    if (!selection) return { connector, selectionVersion: 0 };
    const approved = this.catalog.choose(key.data);
    if (approved?.digest !== selection.digest || approved.endpoint !== connector.origin)
      return undefined;
    return { connector, selectionVersion: selection.configVersion };
  }
}

export function exclusiveProcessResources(allocation: RuntimeAllocation): readonly string[] {
  const { route } = allocation;
  const volumes = [allocation.stateVolume.id];
  const roles: string[] = [];
  if (route.provider !== 'telegram') {
    volumes.push(route.socket.volume.id);
    roles.push(route.socket.apiRelayId);
  }
  if (route.provider !== 'whatsapp') {
    const { tunnel } = route;
    volumes.push(tunnel.ipcVolume.id, tunnel.statusVolume.id);
    roles.push(tunnel.holderId, tunnel.gatewayId, tunnel.innerRelayId, tunnel.outerRelayId);
  }
  const keys = [...volumes.map((id) => 'volume:' + id), ...roles.map((id) => 'container:' + id)];
  if (route.provider !== 'whatsapp') keys.push('namespace:' + route.tunnel.namespaceId);
  if (route.provider === 'telegram')
    keys.push('endpoint:' + route.tcp.networkId + ':' + route.tcp.address);
  keys.push('registry:' + allocation.registry.identity);
  return keys;
}

/** Connector selection is shared by accounts. Only the independently authenticated owner
 * can attest this controller's exact resources. No connector credential leaves this adapter. */
export class PlatformProcessResources {
  constructor(
    private readonly runtime: PlatformConnectorRuntime,
    private readonly inventory: PlatformRuntimeInventorySource,
    readonly controllers: RuntimeControllerTransactions,
  ) {}

  async confirm(
    controller: object,
    expected: RuntimeAccountIdentity,
    binding: Readonly<{ credentialRef: string; actorId: string }>,
    signal: AbortSignal,
  ): Promise<RuntimeAllocation> {
    signal.throwIfAborted();
    const key = Object.freeze({ tenantId: expected.tenantId, accountId: expected.accountId });
    const read = async () => {
      try {
        const raw = await this.inventory.readCurrent(controller, key, signal);
        signal.throwIfAborted();
        return runtimeAllocation.parse(raw);
      } catch {
        throw new ProviderAccountUnavailableError();
      }
    };
    const first = await read();
    if (!isDeepStrictEqual(expected, first.account) || first.route.provider !== expected.provider)
      throw new ProviderAccountUnavailableError();
    const exclusive = exclusiveProcessResources(first);
    if (first.controllerId !== binding.actorId || new Set(exclusive).size !== exclusive.length)
      throw new ProviderAccountUnavailableError();
    const selection = await this.runtime.resolve(
      {
        provider: expected.provider,
        connectorId: expected.connectorId,
        companyId: expected.companyId,
        profile: expected.profile,
        privateCredentialRef: binding.credentialRef,
      },
      signal,
    );
    if (selection?.selectionVersion !== first.connectorSelectionVersion)
      throw new ProviderAccountUnavailableError();
    if (!isDeepStrictEqual(first, await read())) throw new ProviderAccountUnavailableError();
    return first;
  }
}
