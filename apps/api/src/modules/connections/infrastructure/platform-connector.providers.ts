import { NativeProviderDirectResolve } from '../application/provider-direct-resolve.js';
import { HttpNativeProviderDirectResolve } from './provider-direct-resolve-http.js';
import { NativeCallConnector } from '../application/native-call-connector.js';
import { CurrentNativeCallConnector } from './native-call-connector.js';
import type { Provider } from '@nestjs/common';
import { PlatformRuntimeInventorySource } from '../application/provider-account-lifecycle.js';
import { EnvSchema } from '#platform/config/env.schema';
import {
  DeploymentRuntimeInventory,
  RuntimeControllerTransactions,
} from './platform-runtime-inventory.js';
import { RuntimeAccountMetadata } from './provider-account-lifecycle.facade.js';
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
  PlatformProcessResources,
} from './platform-connector-runtime.js';
import { AssignedConnectorRuntimeHealthSource } from './connector-runtime-health-source.js';
import { PostgresPlatformConnectorConfiguration } from './platform-connector-store.js';

export const platformConnectorProviders: readonly Provider[] = [
  { provide: NativeCallConnector, useClass: CurrentNativeCallConnector },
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
  { provide: NativeProviderDirectResolve, useClass: HttpNativeProviderDirectResolve },
  RuntimeAccountMetadata,
  {
    provide: DeploymentRuntimeInventory,
    useFactory: () =>
      new DeploymentRuntimeInventory(
        EnvSchema.shape.MESSAGEBOX_RUNTIME_INVENTORY_FILE.parse(
          process.env['MESSAGEBOX_RUNTIME_INVENTORY_FILE'],
        ),
      ),
  },
  { provide: PlatformRuntimeInventorySource, useExisting: DeploymentRuntimeInventory },
  RuntimeControllerTransactions,
  {
    provide: PlatformProcessResources,
    useFactory: (
      runtime: PlatformConnectorRuntime,
      inventory: PlatformRuntimeInventorySource,
      controllers: RuntimeControllerTransactions,
    ) => new PlatformProcessResources(runtime, inventory, controllers),
    inject: [
      PlatformConnectorRuntime,
      PlatformRuntimeInventorySource,
      RuntimeControllerTransactions,
    ],
  },
  { provide: ConnectorRuntimeHealthSource, useClass: AssignedConnectorRuntimeHealthSource },
  {
    provide: ConnectorRuntimeHealth,
    useFactory: (runtime: PlatformConnectorRuntime, source: ConnectorRuntimeHealthSource) =>
      new BoundConnectorRuntimeHealth(source, runtime),
    inject: [PlatformConnectorRuntime, ConnectorRuntimeHealthSource],
  },
];
