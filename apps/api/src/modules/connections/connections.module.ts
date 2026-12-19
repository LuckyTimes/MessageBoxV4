import { NativeCallConnector } from './application/native-call-connector.js';
import { ProviderDirectResolve } from './application/provider-direct-resolve.js';
import { PrivateRichContentFacade } from './application/private-rich-content.facade.js';
import { PrivateRichContentTransport } from './infrastructure/private-rich-content-transport.js';
import { whatsAppCommunityProviders } from './whatsapp-community.providers.js';
import { WhatsAppCommunityObservationFacade } from './application/whatsapp-community-observation.facade.js';
import { InboundGatewayServicePolicy } from './infrastructure/inbound-gateway-service-policy.js';
import { NativeAccountServiceAdmission } from '#platform/database/native-account-service';
import * as InboundSource from './application/provider-inbound-source.facade.js';
import { inboundSourceProviders } from './infrastructure/provider-inbound-source.js';
import { MediaModule } from '#modules/media';
import {
  ProviderInboundFacade,
  ProviderInboundRegistration,
} from './application/provider-inbound.facade.js';
import { CurrentInboundAccounts } from './infrastructure/provider-inbound-accounts.js';
import { ProviderInboundAuthority } from './infrastructure/provider-inbound-authority.js';
import { CurrentProviderInboundRegistration } from './infrastructure/provider-inbound-registration.js';
import { CurrentProviderInboundGateway } from './infrastructure/provider-inbound-gateway.js';
import {
  ProviderOutboundRegistration,
  ProviderDispatchOwnerRegistration,
} from './application/provider-outbound-registration.js';
import { ProviderDispatchFacade } from './application/provider-dispatch.facade.js';
import { ProviderDispatchAuthority } from './infrastructure/provider-dispatch-authority.js';
import { CurrentProviderOutboundRegistration } from './infrastructure/provider-outbound-registration.js';
import { CurrentOutboundAccounts } from './infrastructure/provider-outbound-accounts.js';
import { CurrentOutboundSupport } from './infrastructure/provider-outbound-support.js';
import { CurrentProviderDispatchGateway } from './infrastructure/provider-dispatch-gateway.js';
import * as Auth from './application/provider-auth.js';
import { telegramCompanyProviders } from './infrastructure/telegram-company-settings.storage.js';
import { TelegramCompanySettingsController } from './presentation/telegram-company-settings.controller.js';
import { ProviderAuthScope } from './application/provider-auth-scope.js';
import { ProviderAuthAccess } from './application/provider-auth-access.js';
import {
  ProviderAuthPrivateStorage,
  ProviderAuthRegistration,
} from './application/provider-auth-private.js';
import { providerAuthRuntimeProviders } from './infrastructure/provider-auth-registration.js';
import { PrivateProviderAuthStorage } from './infrastructure/private-provider-auth-storage.js';
import { ProviderAuthAdapter } from './infrastructure/provider-auth-adapter.js';
import { PostgresProviderAuthRepository } from './infrastructure/persistence/provider-auth.repository.js';
import { ProviderAuthController } from './presentation/provider-auth.controller.js';
import {
  ProviderOperationCapabilitiesFacade,
  ProviderOperationRegistration,
} from './application/provider-operation-capabilities.js';
import {
  CurrentProviderOperationCapabilities,
  ProviderOperationReader,
} from './infrastructure/provider-operation-capabilities.js';
import {
  DeliveryObservationFacade,
  DeliveryAttemptRegistration,
} from './application/delivery-observation.facade.js';
import { DeliveryObservationTransport } from './domain/delivery-observation.js';
import { DeliveryObservationAuthority } from './infrastructure/delivery-observation-authority.js';
import { CurrentDeliveryObservations } from './infrastructure/delivery-observation-adapter.js';
import { ProviderDeliveryOrigins } from './infrastructure/provider-delivery-origins.js';
import { RegisteredDeliveryObservationTransport } from './infrastructure/provider-delivery-transport.js';
import { TenantAdmissionRegistry } from '#platform/database/tenant-admission';
import { ProviderReceiptAuthority } from './application/provider-receipt-authority.js';
import { ProviderReceiptAuthentication } from './infrastructure/provider-receipt-authentication.js';
import { CurrentProviderReceiptAuthority } from './infrastructure/provider-receipt-authority.js';
import {
  ProviderAccountLifecycleFacade,
  ProviderStopRepository,
  ProviderStopExecutor,
} from './application/provider-account-lifecycle.js';
import { CurrentProviderAccountLifecycle } from './infrastructure/provider-account-lifecycle.facade.js';
import { PostgresProviderStopRepository } from './infrastructure/persistence/provider-stop-intents.repository.js';
import { ProviderDispatchPermits } from './infrastructure/provider-dispatch-permit.js';
import { ProviderStopObservation } from './infrastructure/provider-stop-observation.js';
import { PrivateProviderStopTransport } from './infrastructure/provider-private-stop-transport.js';
import {
  CurrentProviderStopExecutor,
  ProviderStopDispatch,
} from './infrastructure/provider-stop-executor.js';
import {
  IdentityModule,
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { AuditModule } from '#modules/audit';
import {
  AccountHistoryDiagnosticsRegistration,
  ConnectorLogCursor,
  ConnectorLogJournal,
  ReadConnectorOperations,
  RegisteredAccountHistoryDiagnostics,
} from './application/connector-operations.js';
import { ConnectorRuntimeHealth } from './domain/connector-operations.js';
import { connectorLogProviders } from './infrastructure/connector-operations-adapter.js';
import { ConnectorOperationsController } from './presentation/connector-operations.controller.js';
import { ConfigModule } from '#platform/config/config.module';
import { ProviderPort, ProviderCapabilityTransport } from './domain/provider-contract.js';
import { ProviderContractAdapter } from './infrastructure/provider-contract-adapter.js';
import { PrivateProviderCapabilityTransport } from './infrastructure/provider-private-capability-transport.js';
import { providerCapabilityContexts } from './infrastructure/provider-capabilities-projection.js';
import { ReadProviderCapabilities } from './application/read-provider-capabilities.use-case.js';
import { ProviderContractController } from './presentation/provider-contract.controller.js';
import { ProviderCapabilitiesFacade } from './application/provider-contract.js';
import { CurrentProviderCapabilities } from './infrastructure/provider-capabilities.facade.js';
import {
  ProviderAccountResourceReader,
  ProviderAccountResourceProducer,
} from './infrastructure/provider-account-resource-producer.js';
import { HistoryAccountsFacade } from './application/history-accounts.facade.js';
import { CurrentSendAccounts } from './infrastructure/current-send-accounts.js';
import { Module } from '@nestjs/common';
import { HttpMaxOutboundRuntime, StockMaxOutbound } from './infrastructure/max-outbound-http.js';
import { platformConnectorProviders } from './infrastructure/platform-connector.providers.js';
import { PlatformConnectorConfigurationController } from './presentation/platform-connector-configuration.controller.js';
import { CabinetSsoFacade, IntegrationsModule } from '#modules/integrations';
import { AppConfig } from '#platform/config/app-config';
import { AccessFacade, AccessModule } from '#modules/access';
import { WorkspacesModule } from '#modules/workspaces';
import { DatabaseModule } from '#platform/database/database.module';
import { ConnectionFacade } from './application/provider-accounts.js';

@Module({
  imports: [
    IntegrationsModule,
    MediaModule,
    AccessModule,
    AuditModule,
    WorkspacesModule,
    DatabaseModule,
    IdentityModule,
    ConfigModule,
  ],
  controllers: [
    ProviderContractController,
    ProviderAuthController,
    TelegramCompanySettingsController,
    ConnectorOperationsController,
    PlatformConnectorConfigurationController,
  ],
  providers: [
    { provide: PrivateRichContentFacade, useClass: PrivateRichContentTransport },
    ...platformConnectorProviders,
    ProviderDirectResolve,
    InboundGatewayServicePolicy,
    CurrentInboundAccounts,
    ...inboundSourceProviders,
    ProviderInboundAuthority,
    CurrentProviderInboundRegistration,
    { provide: ProviderInboundRegistration, useExisting: CurrentProviderInboundRegistration },
    { provide: ProviderInboundFacade, useClass: CurrentProviderInboundGateway },
    ProviderDispatchAuthority,
    CurrentProviderOutboundRegistration,
    { provide: ProviderOutboundRegistration, useExisting: CurrentProviderOutboundRegistration },
    {
      provide: ProviderDispatchOwnerRegistration,
      useExisting: CurrentProviderOutboundRegistration,
    },
    CurrentOutboundAccounts,
    HttpMaxOutboundRuntime,
    StockMaxOutbound,
    CurrentOutboundSupport,
    { provide: ProviderDispatchFacade, useClass: CurrentProviderDispatchGateway },
    Auth.ProviderAuthUseCase,
    ...telegramCompanyProviders,
    ProviderAuthScope,
    ProviderAuthAccess,
    ...providerAuthRuntimeProviders,
    { provide: ProviderAuthPrivateStorage, useClass: PrivateProviderAuthStorage },
    { provide: Auth.ProviderAuthEffects, useClass: ProviderAuthAdapter },
    { provide: Auth.ProviderAuthRepository, useClass: PostgresProviderAuthRepository },
    ProviderOperationRegistration,
    ProviderOperationReader,
    {
      provide: ProviderOperationCapabilitiesFacade,
      useClass: CurrentProviderOperationCapabilities,
    },
    DeliveryAttemptRegistration,
    DeliveryObservationAuthority,
    ProviderDeliveryOrigins,
    { provide: DeliveryObservationFacade, useClass: CurrentDeliveryObservations },
    { provide: DeliveryObservationTransport, useClass: RegisteredDeliveryObservationTransport },
    ProviderReceiptAuthentication,
    CurrentProviderReceiptAuthority,
    { provide: ProviderReceiptAuthority, useExisting: CurrentProviderReceiptAuthority },
    { provide: ProviderAccountLifecycleFacade, useClass: CurrentProviderAccountLifecycle },
    { provide: ProviderStopRepository, useClass: PostgresProviderStopRepository },
    ProviderDispatchPermits,
    ProviderStopObservation,
    PrivateProviderStopTransport,
    { provide: ProviderStopExecutor, useClass: CurrentProviderStopExecutor },
    ProviderStopDispatch,
    ReadProviderCapabilities,
    RegisteredAccountHistoryDiagnostics,
    {
      provide: AccountHistoryDiagnosticsRegistration,
      useExisting: RegisteredAccountHistoryDiagnostics,
    },
    ...connectorLogProviders,
    {
      provide: ReadConnectorOperations,
      useFactory: (
        ...[
          cookies, authentication, cabinet, config,
          transactions,
          accounts,
          capabilities,
          access,
          runtime,
          history,
          journal,
          cursors,
        ]: [
          LocalCookieAuthenticationFacade, LocalAuthenticationFacade, CabinetSsoFacade, AppConfig,
          TransactionRunner,
          ConnectionFacade,
          ProviderCapabilitiesFacade,
          AccessFacade,
          ConnectorRuntimeHealth,
          RegisteredAccountHistoryDiagnostics,
          ConnectorLogJournal,
          ConnectorLogCursor,
        ]
      ): ReadConnectorOperations =>
        new ReadConnectorOperations({
          cookies, authentication, cabinet, config,
          transactions,
          accounts,
          capabilities,
          access,
          runtime,
          history,
          journal,
          cursors,
        }),
      inject: [
        LocalCookieAuthenticationFacade, LocalAuthenticationFacade, CabinetSsoFacade, AppConfig,
        TransactionRunner,
        ConnectionFacade,
        ProviderCapabilitiesFacade,
        AccessFacade,
        ConnectorRuntimeHealth,
        RegisteredAccountHistoryDiagnostics,
        ConnectorLogJournal,
        ConnectorLogCursor,
      ],
    },
    { provide: ProviderCapabilityTransport, useClass: PrivateProviderCapabilityTransport },
    {
      provide: ProviderPort,
      useFactory: (transport: ProviderCapabilityTransport): ProviderPort =>
        new ProviderContractAdapter(transport, providerCapabilityContexts),
      inject: [ProviderCapabilityTransport],
    },
    ProviderAccountResourceReader,
    ProviderAccountResourceProducer,
    { provide: ProviderCapabilitiesFacade, useClass: CurrentProviderCapabilities },
    CurrentSendAccounts,
    ...whatsAppCommunityProviders,
  ],
  exports: [
    AccountHistoryDiagnosticsRegistration,
    PrivateRichContentFacade,
    NativeCallConnector,
    WhatsAppCommunityObservationFacade,
    ProviderDirectResolve,
    ProviderCapabilityTransport,
    InboundSource.ProviderInboundSourceFacade,
    InboundSource.ProviderInboundSourceRegistration,
    ProviderInboundRegistration,
    ProviderInboundFacade,
    ProviderOutboundRegistration,
    ProviderDispatchOwnerRegistration,
    ProviderDispatchFacade,
    ProviderAuthRegistration,
    ProviderOperationRegistration,
    ProviderOperationCapabilitiesFacade,
    DeliveryObservationFacade,
    DeliveryAttemptRegistration,
    ProviderReceiptAuthority,
    ProviderAccountLifecycleFacade,
    ProviderStopExecutor,
    ConnectionFacade,
    HistoryAccountsFacade,
    ProviderCapabilitiesFacade,
  ],
})
export class ConnectionsModule {
  constructor(
    authority: CurrentProviderReceiptAuthority,
    admission: TenantAdmissionRegistry,
    source: InboundSource.ProviderInboundSourceFacade,
    native: NativeAccountServiceAdmission,
  ) {
    native.register(source);
    admission.registerProviderReceiptVerifier(authority.verifier());
  }
}
