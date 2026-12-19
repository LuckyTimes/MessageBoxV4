import { IntegrationsModule } from '#modules/integrations';
import { CallIframeContext, CallSessions } from './application/call-iframe-context.js';
import { PrivateCallMediaHandshake } from './infrastructure/private-call-media-handshake.js';
import { ConnectionFacade } from '#modules/connections';
import { ConfigModule } from '#platform/config/config.module';
import { CallMediaUpgradeListener } from './presentation/call-media-upgrade.js';
import { CallMediaTicketIndex } from './application/call-media-ticket-index.js';
import { CallMediaCabinetAdmission } from './application/call-media-cabinet.js';
import { CallMediaDialogRegistration } from './application/call-media-dialog.js';
import {
  CallMediaIngress,
  CallMediaIngressDependencies,
  CallMediaIngressTransport,
} from './application/call-media-ingress.js';
import { CurrentCallMediaIngressTransport } from './infrastructure/call-media-ingress-adapter.js';
import { CallMediaController } from './presentation/call-media.controller.js';
import { CallQuery } from './application/call-query.js';
import { CallControl } from './application/call-control.js';
import { Module } from '@nestjs/common';
import {
  CallMedia,
  CallMediaStore,
  CallMediaTransportAuthority,
} from './application/call-media.js';
import {
  ManagedCallMediaTransport,
  PrivateCallMediaDriver,
} from './infrastructure/managed-call-media-transport.js';
import { CallUnavailableError } from './domain/call-control.js';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { PostgresCallMediaStore } from './infrastructure/call-media-adapter.js';
import { IdentityModule } from '#modules/identity';
import {
  AccessFacade,
  AccessModule,
  AccessReadFacade,
  SessionResourceAuthorityFacade,
  SendEligibilityFacade,
} from '#modules/access';
import {
  ChannelConsentFacade,
  MessagingModule,
  MessageResourceReferencesFacade,
} from '#modules/messaging';
import { ConnectionsModule } from '#modules/connections';
import { DatabaseModule } from '#platform/database/database.module';
import {
  CallAuthority,
  CallStore,
  CallProvider,
  CallMediaReadiness,
  CallClock,
  CallExecutionDependencies,
} from './application/call-control-ports.js';
import {
  CurrentCallAuthorityAdapter,
  PostgresCallStore,
  CurrentCallMediaReadiness,
  SystemCallClock,
} from './infrastructure/call-control-adapter.js';
import { AccountBoundCallProvider } from './infrastructure/account-bound-calls.js';
import { AccountBoundCallMedia } from './infrastructure/account-bound-call-media.js';
import { CallMediaNativeBindings } from './infrastructure/call-media-native-bindings.js';
import { CallControlController } from './presentation/call-control.controller.js';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    IdentityModule,
    IntegrationsModule,
    AccessModule,
    MessagingModule,
    ConnectionsModule,
  ],
  controllers: [CallControlController, CallMediaController],
  providers: [
    CallControl,
    CallIframeContext,
    CallSessions,
    CallMediaCabinetAdmission,
    CallMediaTicketIndex,
    CallMediaUpgradeListener,
    {
      provide: PrivateCallMediaHandshake,
      useFactory: (connections: ConnectionFacade, clock: CallClock) =>
        new PrivateCallMediaHandshake(connections, clock),
      inject: [ConnectionFacade, CallClock],
    },
    CallMediaIngress,
    CallMediaIngressDependencies,
    CallMediaDialogRegistration,
    AccountBoundCallMedia,
    {
      provide: CallMediaIngressTransport,
      useFactory: (
        ...[transport, handshake, clock, stock, binding]: [
          ManagedCallMediaTransport,
          PrivateCallMediaHandshake,
          CallClock,
          AccountBoundCallMedia,
          CallMediaNativeBindings?,
        ]
      ) => new CurrentCallMediaIngressTransport(transport, handshake, clock, binding ?? stock),
      inject: [
        ManagedCallMediaTransport,
        PrivateCallMediaHandshake,
        CallClock,
        AccountBoundCallMedia,
        { token: CallMediaNativeBindings, optional: true },
      ],
    },
    CallQuery,
    { provide: CallMediaStore, useClass: PostgresCallMediaStore },
    {
      provide: CallAuthority,
      useFactory: (
        ...[access, reads, channels, references, sessions, eligibility, connections]: [
          AccessFacade,
          AccessReadFacade,
          ChannelConsentFacade,
          MessageResourceReferencesFacade,
          SessionResourceAuthorityFacade,
          SendEligibilityFacade,
          ConnectionFacade,
        ]
      ) =>
        new CurrentCallAuthorityAdapter(
          access,
          reads,
          { channels, references, sessions, eligibility },
          connections,
        ),
      inject: [
        AccessFacade,
        AccessReadFacade,
        ChannelConsentFacade,
        MessageResourceReferencesFacade,
        SessionResourceAuthorityFacade,
        SendEligibilityFacade,
        ConnectionFacade,
      ],
    },
    { provide: CallStore, useClass: PostgresCallStore },
    { provide: CallProvider, useClass: AccountBoundCallProvider },
    { provide: CallMediaReadiness, useClass: CurrentCallMediaReadiness },
    {
      provide: ManagedCallMediaTransport,
      useFactory: (clock: CallClock, driver?: PrivateCallMediaDriver) =>
        new ManagedCallMediaTransport(clock, (lease, lifetime) => {
          if (driver === undefined) throw new CallUnavailableError();
          return driver.connect(lease, lifetime);
        }),
      inject: [CallClock, { token: PrivateCallMediaDriver, optional: true }],
    },
    {
      provide: CallMedia,
      useFactory: (
        transactions: TransactionRunner,
        execution: CallExecutionDependencies,
        ...media: [CallMediaStore, ManagedCallMediaTransport, CallMediaTransportAuthority?]
      ) =>
        new CallMedia(transactions, execution.ports, {
          store: media[0],
          transport: media[1],
          authority: media[2] ?? {
            current: () => Promise.reject(new CallUnavailableError()),
            verifyCleanup: () => Promise.resolve(false),
          },
        }),
      inject: [
        TransactionRunner,
        CallExecutionDependencies,
        CallMediaStore,
        ManagedCallMediaTransport,
        { token: CallMediaTransportAuthority, optional: true },
      ],
    },
    { provide: CallClock, useClass: SystemCallClock },
    {
      provide: CallExecutionDependencies,
      useFactory: (
        ...ports: [CallAuthority, CallProvider, CallMediaReadiness, CallStore, CallClock]
      ) => ({
        ports: {
          authority: ports[0],
          provider: ports[1],
          media: ports[2],
          store: ports[3],
          clock: ports[4],
        },
      }),
      inject: [CallAuthority, CallProvider, CallMediaReadiness, CallStore, CallClock],
    },
  ],
  exports: [CallControl, CallMediaDialogRegistration],
})
export class CallsModule {}
