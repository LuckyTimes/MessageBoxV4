import type { Provider } from '@nestjs/common';
import { ConnectionFacade, ProviderAccountRepository } from './application/provider-accounts.js';
import { HistoryAccountsFacade } from './application/history-accounts.facade.js';
import { WhatsAppCommunityObservationFacade } from './application/whatsapp-community-observation.facade.js';
import { CurrentConnectionFacade } from './infrastructure/provider-accounts-adapter.js';
import { DrizzleProviderAccountRepository } from './infrastructure/persistence/drizzle-provider-accounts.repository.js';
import { PostgresHistoryAccounts } from './infrastructure/history-accounts.adapter.js';
import {
  PrivateWhatsAppCommunityPair,
  StockWhatsAppCommunityObservation,
} from './infrastructure/whatsapp-community-pair.js';

import { PrivateWhatsAppCommunityTree } from './infrastructure/whatsapp-community-tree.js';

export const whatsAppCommunityProviders: readonly Provider[] = [
  { provide: HistoryAccountsFacade, useClass: PostgresHistoryAccounts },
  { provide: ProviderAccountRepository, useClass: DrizzleProviderAccountRepository },
  { provide: ConnectionFacade, useClass: CurrentConnectionFacade },
  PrivateWhatsAppCommunityPair,
  PrivateWhatsAppCommunityTree,
  { provide: WhatsAppCommunityObservationFacade, useClass: StockWhatsAppCommunityObservation },
];
