import type { Provider } from '@nestjs/common';
import { PlatformConnectorAuditPort } from '#modules/audit';
import { PlatformAuthenticationFacade } from '#modules/identity';
import { PlatformConnectorControl } from '#platform/database/platform-connector-control';
import {
  ConfigurePlatformConnector,
  PlatformConnectorCatalog,
  PlatformConnectorConfigurationStore,
} from '../application/platform-connector-configuration.js';
import { ConnectorRuntimeHealth } from '../domain/connector-operations.js';
import {
  BoundConnectorRuntimeHealth,
  ConnectorRuntimeHealthSource,
} from './connector-operations-adapter.js';
import {
  ConfiguredPlatformConnectorCatalog,
  PlatformConnectorRuntime,
} from './platform-connector-runtime.js';
import { PostgresPlatformConnectorConfiguration } from './platform-connector-store.js';

export const platformConnectorProviders: readonly Provider[] = [
  {
    provide: ConfigurePlatformConnector,
    useFactory: (
      ...[authentication, control, catalog, store, audit]: [
        PlatformAuthenticationFacade,
        PlatformConnectorControl,
        PlatformConnectorCatalog,
        PlatformConnectorConfigurationStore,
        PlatformConnectorAuditPort,
      ]
    ): ConfigurePlatformConnector =>
      new ConfigurePlatformConnector({ authentication, control, catalog, store, audit }),
    inject: [
      PlatformAuthenticationFacade,
      PlatformConnectorControl,
      PlatformConnectorCatalog,
      PlatformConnectorConfigurationStore,
      PlatformConnectorAuditPort,
    ],
  },
  { provide: PlatformConnectorCatalog, useClass: ConfiguredPlatformConnectorCatalog },
  {
    provide: PlatformConnectorConfigurationStore,
    useClass: PostgresPlatformConnectorConfiguration,
  },
  PlatformConnectorRuntime,
  {
    provide: ConnectorRuntimeHealth,
    useFactory: (
      runtime: PlatformConnectorRuntime,
      source?: ConnectorRuntimeHealthSource,
    ): ConnectorRuntimeHealth =>
      source
        ? new BoundConnectorRuntimeHealth(source, runtime)
        : { read: () => Promise.resolve('unknown') },
    inject: [PlatformConnectorRuntime, { token: ConnectorRuntimeHealthSource, optional: true }],
  },
];
