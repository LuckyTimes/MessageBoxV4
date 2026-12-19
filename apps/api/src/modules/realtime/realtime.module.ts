import type { CabinetBrokerConfig } from '#platform/config/realtime-broker';
import {
  CabinetBrokerTickets,
  centrifugoPublisher,
} from './infrastructure/cabinet-broker.adapter.js';
import { BrokerConnect } from './application/broker-connect.js';
import { BrokerConnectController } from './presentation/broker-connect.controller.js';
import { AccessModule } from '#modules/access';
import { IdentityModule } from '#modules/identity';
import { IntegrationsModule } from '#modules/integrations';
import { WorkspacesModule } from '#modules/workspaces';
import { TenantAdmissionRegistry } from '#platform/database/tenant-admission';
import { PrivacyPartitions } from './infrastructure/privacy-partitions.js';
import { PrivacyTargets } from './infrastructure/privacy-targets.adapter.js';
import { PrivacyJournals } from './infrastructure/privacy-journals.js';
import { RealtimePrivacyRecovery } from './infrastructure/privacy-recovery.worker.js';
import {
  PostgresSubscriptionBindings,
  RealtimeSubscriptionBindings,
} from './infrastructure/subscription-bindings.adapter.js';
import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import {
  MessagingModule,
  RealtimeControl,
  MessagingRealtimeJournal,
  MessagingRealtimeWorkerSource,
} from '#modules/messaging';
import { DatabaseModule } from '#platform/database/database.module';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DATABASE, type TenantDatabase } from '#platform/database/transaction';
import {
  PublishRealtimeHintsUseCase,
  RealtimeLocalWorker,
  ScheduledRealtimeWorker,
  type RealtimeLocalBroker,
} from './application/publish-realtime-hints.use-case.js';
import { CentrifugoLocalRevocation } from './infrastructure/centrifugo-local-revocation.adapter.js';
import { PostgresRealtimeDeliveryStore } from './infrastructure/delivery-store.adapter.js';

function deliveryProviders(
  broker: RealtimeLocalBroker,
  revocation?: CentrifugoLocalRevocation,
): Provider[] {
  return [
    {
      provide: PublishRealtimeHintsUseCase,
      inject: [MessagingRealtimeJournal],
      useFactory: (journal: MessagingRealtimeJournal) =>
        new PublishRealtimeHintsUseCase(journal, broker),
    },
    {
      provide: RealtimeLocalWorker,
      inject: [
        MessagingRealtimeWorkerSource,
        PublishRealtimeHintsUseCase,
        TransactionRunner,
        DATABASE,
      ],
      useFactory: (
        source: MessagingRealtimeWorkerSource,
        publisher: PublishRealtimeHintsUseCase,
        transactions: TransactionRunner,
        database: TenantDatabase,
      ) =>
        new ScheduledRealtimeWorker(
          revocation ? revocation.follow(source) : source,
          publisher,
          (grant, signal) =>
            new PostgresRealtimeDeliveryStore(transactions, database, (work) =>
              grant.withCurrent(async (scope, current) => {
                signal.throwIfAborted();
                const result = await work(scope, current);
                signal.throwIfAborted();
                return result;
              }),
            ),
        ),
    },
  ];
}

@Module({})
export class RealtimeModule {
  static forCabinet(config?: CabinetBrokerConfig): DynamicModule {
    if (!config) return { module: RealtimeModule };
    const origin = new URL(config.apiOrigin);
    const revocation = new CentrifugoLocalRevocation(origin, config.apiKey);
    const worker = this.forLocalWorker(
      centrifugoPublisher(origin, config.apiKey),
      revocation,
      config.tenants,
    );
    return {
      ...worker,
      controllers: [BrokerConnectController],
      providers: [
        ...(worker.providers ?? []),
        {
          provide: BrokerConnect,
          inject: [RealtimeControl, RealtimeSubscriptionBindings],
          useFactory: (control: RealtimeControl | null, bindings: RealtimeSubscriptionBindings) => {
            if (!control)
              throw new Error(
                'Configured realtime broker requires cabinet control and session settings.',
              );
            const tickets = new CabinetBrokerTickets(config, control, bindings, revocation);
            control.cabinet.registerBroker(tickets);
            return tickets;
          },
        },
      ],
    };
  }

  /** Opt-in composition for a local worker on the admitted delivery-store batch. */
  static forLocalWorker(
    broker: RealtimeLocalBroker,
    revocation?: CentrifugoLocalRevocation,
    privacyTenants?: readonly string[],
  ): DynamicModule {
    if (privacyTenants && !revocation)
      throw new Error('Privacy recovery requires the configured broker.');
    const privacy = privacyTenants
      ? [
          {
            provide: PrivacyPartitions,
            inject: [TenantAdmissionRegistry, TransactionRunner],
            useFactory: (registry: TenantAdmissionRegistry, runner: TransactionRunner) =>
              new PrivacyPartitions(privacyTenants, registry, runner),
          },
          PostgresSubscriptionBindings,
          RealtimeSubscriptionBindings,
          PrivacyTargets,
          PrivacyJournals,
          RealtimePrivacyRecovery,
        ]
      : [];
    return {
      module: RealtimeModule,
      imports: [
        DatabaseModule,
        MessagingModule,
        ...(privacyTenants
          ? [AccessModule, IdentityModule, IntegrationsModule, WorkspacesModule]
          : []),
      ],
      providers: [
        ...privacy,
        ...(revocation ? [{ provide: CentrifugoLocalRevocation, useValue: revocation }] : []),
        ...deliveryProviders(broker, revocation),
      ],
      exports: [
        RealtimeLocalWorker,
        ...(privacyTenants ? [RealtimeSubscriptionBindings, RealtimePrivacyRecovery] : []),
      ],
    };
  }
}
