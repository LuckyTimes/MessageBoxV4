import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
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
