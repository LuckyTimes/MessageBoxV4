import { Module, type DynamicModule } from '@nestjs/common';
import {
  MessagingModule,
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

@Module({})
export class RealtimeModule {
  /** Opt-in composition for a local worker on the admitted delivery-store batch. */
  static forLocalWorker(
    broker: RealtimeLocalBroker,
    revocation?: CentrifugoLocalRevocation,
  ): DynamicModule {
    return {
      module: RealtimeModule,
      imports: [DatabaseModule, MessagingModule],
      providers: [
        ...(revocation ? [{ provide: CentrifugoLocalRevocation, useValue: revocation }] : []),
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
      ],
      exports: [RealtimeLocalWorker],
    };
  }
}
