import {
  PlatformConnectorControl,
  PlatformConnectorDatabase,
} from './platform-connector-control.js';
import { PostgresPlatformConnectorStatements } from './platform-connector-statements.js';
import { PostgresPlatformConnectorControl } from './platform-connector-control.adapter.js';
import {
  PlatformSessionActivationPort,
  PlatformSessionTerminationPort,
  PlatformSessionWriteRegistration,
} from './platform-session-write.js';
import {
  PinnedPlatformSessionWrites,
  PostgresPlatformSessionWrites,
} from './platform-session-write.adapter.js';
import {
  PlatformWorkspaceLifecycleRegistration,
  PlatformWorkspaceLifecycleScopePort,
  PlatformWorkspaceLifecyclePort,
} from './platform-workspace-lifecycle.js';
import {
  PlatformLifecycleRegistry,
  PostgresPlatformWorkspaceLifecycle,
} from './platform-workspace-lifecycle.adapter.js';
import { PlatformSessionReadPort } from './platform-provisioning.js';
import { PostgresPlatformSessionRead } from './platform-provisioning.adapter.js';
import {
  PostgresPlatformSessionLookup,
  PinnedPlatformCredentialStatements,
  PostgresPlatformCredentialLookup,
} from './platform-lookup.adapter.js';
import {
  PlatformCredentialLookupPort,
  PlatformCredentialLookupRegistration,
} from './control-operation.js';
import type { Provider } from '@nestjs/common';
import type { DatabaseRuntime } from './database.module.js';
import { ScopeRegistry } from './transaction.js';
import {
  PlatformControlDatabase,
  PlatformControlStatementRegistration,
} from './platform-control.js';
import {
  PlatformSessionLookupPort,
  PlatformSessionLookupRegistration,
} from './control-operation.js';
import {
  PinnedPlatformStatements,
  PlatformScopeRegistry,
  PostgresPlatformControlDatabase,
} from './platform-control.adapter.js';
import {
  PlatformIdentityRegistration,
  PlatformPermissionRegistration,
  PlatformProvisioningRegistration,
  PlatformProvisioningPort,
  ProvisioningCompletionRegistration,
  ProvisioningCompletionPort,
} from './platform-provisioning.js';
import {
  PinnedPlatformWorkflows,
  PostgresPlatformProvisioning,
} from './platform-provisioning.adapter.js';
import { PlatformCompletionRegistry } from './platform-completion.adapter.js';

const servicesToken = Symbol('PRIVATE_PLATFORM_PROVISIONING_SERVICES');
type Services = Readonly<{
  workflows: PinnedPlatformWorkflows;
  completions: PlatformCompletionRegistry;
}>;
export function platformControlProviders(
  scopesToken: symbol,
  runtimeToken: typeof DatabaseRuntime,
): Provider[] {
  return [
    {
      provide: PostgresPlatformConnectorStatements,
      useFactory: (scopes: PlatformScopeRegistry): PostgresPlatformConnectorStatements =>
        new PostgresPlatformConnectorStatements(scopes),
      inject: [PlatformScopeRegistry],
    },
    { provide: PlatformConnectorDatabase, useExisting: PostgresPlatformConnectorStatements },
    {
      provide: PlatformConnectorControl,
      useFactory: (
        runtime: DatabaseRuntime,
        scopes: PlatformScopeRegistry,
        workflows: PinnedPlatformWorkflows,
        database: PostgresPlatformConnectorStatements,
      ): PlatformConnectorControl =>
        new PostgresPlatformConnectorControl(runtime.pool, scopes, workflows, database),
      inject: [
        runtimeToken,
        PlatformScopeRegistry,
        PinnedPlatformWorkflows,
        PostgresPlatformConnectorStatements,
      ],
    },
    ...sessionWriteProviders(runtimeToken),
    ...lifecycleProviders(scopesToken, runtimeToken),
    ...lookupProviders(runtimeToken),
    ...controlProviders(runtimeToken),
    ...workflowProviders(scopesToken, runtimeToken),
  ];
}
function lookupProviders(runtimeToken: typeof DatabaseRuntime): Provider[] {
  return [
    {
      provide: PlatformSessionReadPort,
      useFactory: (
        runtime: DatabaseRuntime,
        controls: PlatformScopeRegistry,
        workflows: PinnedPlatformWorkflows,
      ): PlatformSessionReadPort =>
        new PostgresPlatformSessionRead(runtime.pool, controls, workflows),
      inject: [runtimeToken, PlatformScopeRegistry, PinnedPlatformWorkflows],
    },
    {
      provide: PinnedPlatformCredentialStatements,
      useFactory: (): PinnedPlatformCredentialStatements =>
        new PinnedPlatformCredentialStatements(),
    },
    {
      provide: PlatformCredentialLookupRegistration,
      useExisting: PinnedPlatformCredentialStatements,
    },
    {
      provide: PlatformCredentialLookupPort,
      useFactory: (
        runtime: DatabaseRuntime,
        statements: PinnedPlatformCredentialStatements,
      ): PlatformCredentialLookupPort =>
        new PostgresPlatformCredentialLookup(runtime.pool, statements),
      inject: [runtimeToken, PinnedPlatformCredentialStatements],
    },
  ];
}
function controlProviders(runtimeToken: typeof DatabaseRuntime): Provider[] {
  return [
    {
      provide: PlatformScopeRegistry,
      useFactory: (): PlatformScopeRegistry => new PlatformScopeRegistry(),
    },
    {
      provide: PinnedPlatformStatements,
      useFactory: (): PinnedPlatformStatements => new PinnedPlatformStatements(),
    },
    { provide: PlatformControlStatementRegistration, useExisting: PinnedPlatformStatements },
    { provide: PlatformSessionLookupRegistration, useExisting: PinnedPlatformStatements },
    {
      provide: PlatformControlDatabase,
      useFactory: (
        scopes: PlatformScopeRegistry,
        statements: PinnedPlatformStatements,
      ): PlatformControlDatabase => new PostgresPlatformControlDatabase(scopes, statements),
      inject: [PlatformScopeRegistry, PinnedPlatformStatements],
    },
    {
      provide: PlatformSessionLookupPort,
      useFactory: (
        runtime: DatabaseRuntime,
        statements: PinnedPlatformStatements,
      ): PlatformSessionLookupPort => new PostgresPlatformSessionLookup(runtime.pool, statements),
      inject: [runtimeToken, PinnedPlatformStatements],
    },
  ];
}
function workflowProviders(scopesToken: symbol, runtimeToken: typeof DatabaseRuntime): Provider[] {
  return [
    {
      provide: PinnedPlatformWorkflows,
      useFactory: (): PinnedPlatformWorkflows => new PinnedPlatformWorkflows(),
    },
    { provide: PlatformIdentityRegistration, useExisting: PinnedPlatformWorkflows },
    { provide: PlatformPermissionRegistration, useExisting: PinnedPlatformWorkflows },
    { provide: PlatformProvisioningRegistration, useExisting: PinnedPlatformWorkflows },
    {
      provide: PlatformCompletionRegistry,
      useFactory: (
        controls: PlatformScopeRegistry,
        tenants: ScopeRegistry,
      ): PlatformCompletionRegistry => new PlatformCompletionRegistry(controls, tenants),
      inject: [PlatformScopeRegistry, scopesToken],
    },
    { provide: ProvisioningCompletionRegistration, useExisting: PlatformCompletionRegistry },
    { provide: ProvisioningCompletionPort, useExisting: PlatformCompletionRegistry },
    {
      provide: servicesToken,
      useFactory: (
        workflows: PinnedPlatformWorkflows,
        completions: PlatformCompletionRegistry,
      ): Services => ({ workflows, completions }),
      inject: [PinnedPlatformWorkflows, PlatformCompletionRegistry],
    },
    {
      provide: PlatformProvisioningPort,
      useFactory: (
        runtime: DatabaseRuntime,
        controls: PlatformScopeRegistry,
        tenants: ScopeRegistry,
        services: Services,
      ): PlatformProvisioningPort =>
        new PostgresPlatformProvisioning(runtime.pool, controls, tenants, services),
      inject: [runtimeToken, PlatformScopeRegistry, scopesToken, servicesToken],
    },
  ];
}
export const platformControlExports = [
  PlatformConnectorControl,
  PlatformConnectorDatabase,
  PlatformSessionActivationPort,
  PlatformSessionTerminationPort,
  PlatformSessionWriteRegistration,
  PlatformWorkspaceLifecycleRegistration,
  PlatformWorkspaceLifecycleScopePort,
  PlatformWorkspaceLifecyclePort,
  PlatformSessionReadPort,
  PlatformCredentialLookupRegistration,
  PlatformCredentialLookupPort,
  PlatformControlStatementRegistration,
  PlatformControlDatabase,
  PlatformSessionLookupPort,
  PlatformSessionLookupRegistration,
  PlatformIdentityRegistration,
  PlatformPermissionRegistration,
  PlatformProvisioningRegistration,
  PlatformProvisioningPort,
  ProvisioningCompletionRegistration,
  ProvisioningCompletionPort,
];

function lifecycleProviders(scopesToken: symbol, runtimeToken: typeof DatabaseRuntime): Provider[] {
  const context = Symbol('PRIVATE_PLATFORM_LIFECYCLE_CONTEXT');
  return [
    {
      provide: context,
      useFactory: (
        runtime: DatabaseRuntime,
        controls: PlatformScopeRegistry,
        tenants: ScopeRegistry,
        identities: PinnedPlatformWorkflows,
      ) => ({ pool: runtime.pool, controls, tenants, identities }),
      inject: [runtimeToken, PlatformScopeRegistry, scopesToken, PinnedPlatformWorkflows],
    },
    {
      provide: PlatformLifecycleRegistry,
      useFactory: (
        controls: PlatformScopeRegistry,
        tenants: ScopeRegistry,
      ): PlatformLifecycleRegistry => new PlatformLifecycleRegistry(controls, tenants),
      inject: [PlatformScopeRegistry, scopesToken],
    },
    { provide: PlatformWorkspaceLifecycleRegistration, useExisting: PlatformLifecycleRegistry },
    { provide: PlatformWorkspaceLifecycleScopePort, useExisting: PlatformLifecycleRegistry },
    {
      provide: PlatformWorkspaceLifecyclePort,
      useFactory: (
        services: ConstructorParameters<typeof PostgresPlatformWorkspaceLifecycle>[0],
        registry: PlatformLifecycleRegistry,
      ): PlatformWorkspaceLifecyclePort =>
        new PostgresPlatformWorkspaceLifecycle(services, registry),
      inject: [context, PlatformLifecycleRegistry],
    },
  ];
}

function sessionWriteProviders(runtimeToken: typeof DatabaseRuntime): Provider[] {
  return [
    {
      provide: PinnedPlatformSessionWrites,
      useFactory: (): PinnedPlatformSessionWrites => new PinnedPlatformSessionWrites(),
    },
    { provide: PlatformSessionWriteRegistration, useExisting: PinnedPlatformSessionWrites },
    {
      provide: PostgresPlatformSessionWrites,
      useFactory: (
        runtime: DatabaseRuntime,
        scopes: PlatformScopeRegistry,
        workflows: PinnedPlatformSessionWrites,
      ): PostgresPlatformSessionWrites =>
        new PostgresPlatformSessionWrites(runtime.pool, scopes, workflows),
      inject: [runtimeToken, PlatformScopeRegistry, PinnedPlatformSessionWrites],
    },
    { provide: PlatformSessionActivationPort, useExisting: PostgresPlatformSessionWrites },
    { provide: PlatformSessionTerminationPort, useExisting: PostgresPlatformSessionWrites },
  ];
}
