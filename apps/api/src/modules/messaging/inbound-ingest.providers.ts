import { DrizzleCallHistory } from './infrastructure/persistence/drizzle-call-history.repository.js';
import { InboundStories } from './infrastructure/inbound-stories.js';
import { InboundReceipts } from './infrastructure/inbound-receipt-adapter.js';
import { InboundCommittedInbox } from './infrastructure/inbound-committed-inbox.js';
import { InboundEventEffects } from './infrastructure/inbound-event-effects.js';
import { InboundIngest } from './application/inbound-ingest.js';
import { InboundIngestPolicy } from './application/inbound-ingest-policy.js';
import { InboundIngestRepository } from './application/inbound-ingest.repository.js';
import {
  InboundRuntimeFacade,
  InboundRuntimeRegistrationFacade,
  RegisteredInboundRuntime,
} from './application/inbound-ingest-runtime.js';
import { PostgresInboundIngest } from './infrastructure/inbound-ingest-adapter.js';
import { InboundStore } from './infrastructure/inbound-store.js';
import { InboundMessages } from './infrastructure/inbound-message-adapter.js';
import { InboundMedia } from './infrastructure/inbound-media-adapter.js';
import { InboundTargets } from './infrastructure/inbound-target-adapter.js';
import { InboundConversations } from './infrastructure/inbound-conversation-adapter.js';
import { InboundEvents } from './infrastructure/inbound-event-adapter.js';
import { AccountHistoryDiagnostics } from './infrastructure/account-history-diagnostics.js';
import { InboundCreationOrder } from './application/inbound-creation-order.js';
import { InboundCreationRepository } from './application/inbound-creation.repository.js';
import { PostgresInboundCreation } from './infrastructure/inbound-creation-adapter.js';
export const inboundIngestProviders = [
  AccountHistoryDiagnostics,
  InboundReceipts,
  DrizzleCallHistory,
  InboundStories,
  InboundCreationOrder,
  { provide: InboundCreationRepository, useClass: PostgresInboundCreation },
  InboundCommittedInbox,
  InboundEventEffects,
  InboundIngest,
  InboundIngestPolicy,
  InboundStore,
  InboundMessages,
  InboundMedia,
  RegisteredInboundRuntime,
  { provide: InboundIngestRepository, useClass: PostgresInboundIngest },
  { provide: InboundRuntimeFacade, useExisting: RegisteredInboundRuntime },
  { provide: InboundRuntimeRegistrationFacade, useExisting: RegisteredInboundRuntime },
  InboundTargets,
  InboundConversations,
  InboundEvents,
];

export { InboundIngestController } from './presentation/inbound-ingest.controller.js';
