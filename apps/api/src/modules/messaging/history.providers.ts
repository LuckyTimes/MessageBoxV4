import type { Provider } from '@nestjs/common';
import { AppConfig } from '#platform/config/app-config';
import * as History from './application/history.js';
import { CallHistoryTimelineReader } from './application/call-history.repository.js';
import { PostgresCallTimelineReader } from './infrastructure/persistence/call-history-timeline.repository.js';
import { HistoryRepository } from './application/history-repository.js';
import { HistoryOperation } from './application/history-operation.js';
import { HistoryPage } from './application/history-page.js';
import { HistoryOwners } from './application/history-owners.js';
import { ReadHistoryUseCase } from './application/history-use-case.js';
import { PostgresHistoryReader } from './infrastructure/history-adapter.js';
import { EncryptedHistoryCursor } from './infrastructure/history-cursor.js';
import { CurrentHistoryContextFactory } from './infrastructure/history-context.js';

export const historyProviders = [
  ReadHistoryUseCase,
  { provide: History.HistoryFacade, useExisting: ReadHistoryUseCase },
  { provide: CallHistoryTimelineReader, useClass: PostgresCallTimelineReader },
  { provide: HistoryRepository, useClass: PostgresHistoryReader },
  { provide: History.HistoryContextFactory, useClass: CurrentHistoryContextFactory },
  {
    provide: History.HistoryCursorCodec,
    useFactory: (config: AppConfig) => new EncryptedHistoryCursor(config.historyCursorKey),
    inject: [AppConfig],
  },
  HistoryOperation,
  { provide: History.HistoryReadCheckpoint, useExisting: HistoryOperation },
  HistoryOwners,
  HistoryPage,
] satisfies Provider[];
