import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Provider } from '@nestjs/common';
import {
  MessageBoxRealtimeRecoveryRequest,
  MessageBoxRealtimeRecoveryResponse,
  MessageBoxRealtimeRefreshRequest,
  MessageBoxRealtimeSubscribeRequest,
  MessageBoxRealtimeSubscriptionResponse,
} from '@app/contracts';
import { RevocationFacade } from '#modules/access';
import {
  LocalAuthenticationFacade,
  LocalCookieAuthenticationFacade,
  LocalMutationSessionFacade,
  LocalOriginalSessionFacade,
} from '#modules/identity';
import { AppConfig } from '#platform/config/app-config';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DATABASE, type TenantDatabase } from '#platform/database/transaction';
import { DialogListReader } from './application/dialog-list.js';
import { HistoryFacade } from './application/history.js';
import { ListDialogsOperation } from './application/list-dialogs.operation.js';
import {
  LocalRealtimeAuthority,
  RealtimeControl,
  RealtimeControlSessions,
  RealtimeSubscriptions,
} from './application/realtime.js';
import {
  MessagingRealtimeJournal,
  MessagingRealtimeWorkerSource,
} from './application/realtime-worker-source.js';
import { SessionStateReader } from './application/session-state.facade.js';
import { RealtimeControlProofs } from './domain/realtime.js';
import {
  LocalRealtimeControlSessions,
  PostgresMessagingRealtimeJournal,
  ProcessRealtimeControlProofs,
  ProcessRealtimeWorkerSource,
} from './infrastructure/realtime-adapter.js';
import { PostgresDialogListReader } from './infrastructure/dialog-list-adapter.js';
import { PostgresSessionStateReader } from './infrastructure/persistence/session-state.query.js';
import { RealtimeControlSchemas } from './presentation/realtime.controller.js';

export { RealtimeControlController } from './presentation/realtime.controller.js';

export function realtimeControlNoStore(
  _request: IncomingMessage,
  response: ServerResponse,
  next: () => void,
): void {
  // Global credential guards can reject before controller headers are applied.
  response.setHeader('Cache-Control', 'no-store');
  next();
}

export const realtimeControlExports = [MessagingRealtimeJournal, MessagingRealtimeWorkerSource];

export const realtimeControlProviders: Provider[] = [
  { provide: DialogListReader, useClass: PostgresDialogListReader },
  ListDialogsOperation,
  { provide: SessionStateReader, useClass: PostgresSessionStateReader },
  {
    provide: LocalRealtimeAuthority,
    inject: [LocalAuthenticationFacade, RevocationFacade, TransactionRunner],
    useFactory: (
      authentication: LocalAuthenticationFacade,
      revocation: RevocationFacade,
      transactions: TransactionRunner,
    ): LocalRealtimeAuthority =>
      new LocalRealtimeAuthority(authentication, revocation, transactions),
  },
  {
    provide: RealtimeSubscriptions,
    inject: [LocalRealtimeAuthority, ListDialogsOperation, HistoryFacade],
    useFactory: (
      authority: LocalRealtimeAuthority,
      dialogs: ListDialogsOperation,
      history: HistoryFacade,
    ): RealtimeSubscriptions => new RealtimeSubscriptions(authority, dialogs, history),
  },
  {
    provide: RealtimeControlSessions,
    inject: [
      LocalMutationSessionFacade,
      LocalOriginalSessionFacade,
      LocalCookieAuthenticationFacade,
      TransactionRunner,
    ],
    useFactory: (
      mutations: LocalMutationSessionFacade,
      originals: LocalOriginalSessionFacade,
      cookies: LocalCookieAuthenticationFacade,
      transactions: TransactionRunner,
    ): RealtimeControlSessions =>
      new LocalRealtimeControlSessions(mutations, originals, cookies, transactions),
  },
  {
    provide: MessagingRealtimeJournal,
    inject: [TransactionRunner, DATABASE],
    useFactory: (
      transactions: TransactionRunner,
      database: TenantDatabase,
    ): MessagingRealtimeJournal => new PostgresMessagingRealtimeJournal(transactions, database),
  },
  {
    provide: ProcessRealtimeWorkerSource,
    inject: [RealtimeSubscriptions, SessionStateReader],
    useFactory: (
      subscriptions: RealtimeSubscriptions,
      states: SessionStateReader,
    ): ProcessRealtimeWorkerSource => new ProcessRealtimeWorkerSource(subscriptions, states),
  },
  { provide: MessagingRealtimeWorkerSource, useExisting: ProcessRealtimeWorkerSource },
  {
    provide: RealtimeControlProofs,
    inject: [AppConfig, ProcessRealtimeWorkerSource],
    useFactory: (
      config: AppConfig,
      worker: ProcessRealtimeWorkerSource,
    ): RealtimeControlProofs | null =>
      config.realtimeControlLimits && config.localAuthPublicOrigin
        ? new ProcessRealtimeControlProofs(config.realtimeControlLimits, worker)
        : null,
  },
  {
    provide: RealtimeControl,
    inject: [
      RealtimeControlSessions,
      RealtimeSubscriptions,
      RealtimeControlProofs,
      SessionStateReader,
    ],
    useFactory: (
      sessions: RealtimeControlSessions,
      subscriptions: RealtimeSubscriptions,
      proofs: RealtimeControlProofs | null,
      states: SessionStateReader,
    ): RealtimeControl | null =>
      proofs === null ? null : new RealtimeControl(sessions, subscriptions, proofs, states),
  },
  {
    provide: RealtimeControlSchemas,
    useValue: {
      subscribe: MessageBoxRealtimeSubscribeRequest,
      refresh: MessageBoxRealtimeRefreshRequest,
      recovery: MessageBoxRealtimeRecoveryRequest,
      subscriptionResponse: MessageBoxRealtimeSubscriptionResponse,
      recoveryResponse: MessageBoxRealtimeRecoveryResponse,
    } satisfies RealtimeControlSchemas,
  },
];
