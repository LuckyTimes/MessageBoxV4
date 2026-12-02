import type { PlatformConnectorAuditPort } from '#modules/audit';
import type { PlatformAuthenticationFacade, PlatformAuthHeaders } from '#modules/identity';
import {
  platformConnectorKey,
  type PlatformConnectorControl,
  type PlatformConnectorKey,
} from '#platform/database/platform-connector-control';
import type { PlatformControlScope } from '#platform/database/platform-control';
import {
  MessageBoxPatchPlatformConnectorConfigurationRequest,
  type MessageBoxPlatformConnectorConfigurationResponse,
} from '@app/contracts';
import {
  InvalidPlatformConnectorConfigurationError,
  PlatformConnectorUnavailableError,
} from '../domain/connector-operations.js';

export type { PlatformConnectorKey };
export type PlatformConnectorSelection = Readonly<{ digest: string; configVersion: number }>;
export type PlatformConnectorChoice = Readonly<{ endpoint: string; digest: string }>;

export abstract class PlatformConnectorCatalog {
  abstract choose(key: PlatformConnectorKey): PlatformConnectorChoice | undefined;
}
export abstract class PlatformConnectorConfigurationStore {
  abstract read(
    scope: PlatformControlScope,
    key: PlatformConnectorKey,
  ): Promise<PlatformConnectorSelection | null>;
  abstract compareAndSwap(
    scope: PlatformControlScope,
    key: PlatformConnectorKey,
    digest: string,
    expectedVersion: number,
  ): Promise<PlatformConnectorSelection>;
}

type PlatformConnectorRequest = Readonly<{ key: unknown; headers: PlatformAuthHeaders }> &
  (Readonly<{ mode: 'read' }> | Readonly<{ mode: 'save'; change: unknown }>);
type ConfigurationPorts = Readonly<{
  authentication: PlatformAuthenticationFacade;
  control: PlatformConnectorControl;
  catalog: PlatformConnectorCatalog;
  store: PlatformConnectorConfigurationStore;
  audit: PlatformConnectorAuditPort;
}>;

export class ConfigurePlatformConnector {
  constructor(private readonly ports: ConfigurationPorts) {}

  async execute(
    request: PlatformConnectorRequest,
    signal: AbortSignal,
  ): Promise<MessageBoxPlatformConnectorConfigurationResponse> {
    const proof =
      request.mode === 'read'
        ? await this.ports.authentication.verifyRead(request.headers, signal)
        : await this.ports.authentication.verifyRequest(request.headers, signal);
    const key = platformConnectorKey.safeParse(request.key);
    if (!key.success) throw new InvalidPlatformConnectorConfigurationError();
    return this.ports.control.run(
      { proof, key: key.data, mode: request.mode, signal },
      async (scope) => {
        const choice = this.ports.catalog.choose(key.data);
        if (!choice) throw new PlatformConnectorUnavailableError();
        const current =
          request.mode === 'read'
            ? await this.ports.store.read(scope, key.data)
            : await this.save(scope, key.data, choice, request.change);
        return {
          approvedEndpoint: choice.endpoint,
          endpoint: current?.digest === choice.digest ? choice.endpoint : null,
          configVersion: current?.configVersion ?? 0,
        };
      },
    );
  }

  private async save(
    scope: PlatformControlScope,
    key: PlatformConnectorKey,
    choice: PlatformConnectorChoice,
    input: unknown,
  ): Promise<PlatformConnectorSelection> {
    const change = MessageBoxPatchPlatformConnectorConfigurationRequest.safeParse(input);
    if (!change.success || change.data.endpoint !== choice.endpoint)
      throw new InvalidPlatformConnectorConfigurationError();
    const changed = await this.ports.store.compareAndSwap(
      scope,
      key,
      choice.digest,
      change.data.expectedVersion,
    );
    await this.ports.audit.stageChange(scope, key, changed.configVersion);
    return changed;
  }
}
