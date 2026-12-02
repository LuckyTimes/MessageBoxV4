import type { Provider } from '@nestjs/common';
import { DeliveryObservationFacade, HistoryAccountsFacade } from '#modules/connections';
import { DATABASE, type TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DialogPurgeFence } from './infrastructure/dialog-purge-fence.js';
import {
  DeliveryRecoveryRepository,
  DeliveryRetryAuthorization,
} from './application/delivery-recovery.repository.js';
import { DeliveryObservationRepository } from './application/delivery-observations.js';
import { PostgresDeliveryRecovery } from './infrastructure/delivery-recovery-adapter.js';
import { PostgresDeliveryObservations } from './infrastructure/delivery-observation-adapter.js';
import { DeliveryRecoveryPolicy } from './application/delivery-recovery-policy.js';
import { DeliveryRecoveryOperation } from './application/delivery-recovery-operation.js';
import { DeliveryReadScope, DeliveryMutationScope } from './application/delivery-recovery-scope.js';
import { DeliveryAttemptOwner } from './application/delivery-attempt-owner.js';
import { DeliveryRecoveryLookup } from './application/delivery-recovery-lookup.js';
import { DeliveryEvidenceOperation } from './application/delivery-evidence-operation.js';
import {
  DeliveryStatusUseCase,
  DeliveryRetryUseCase,
  DeliveryOriginalOutcomeUseCase,
} from './application/delivery-recovery.js';
import {
  DeliveryRecoveryFacade,
  CurrentDeliveryRecovery,
  DeliveryReconcileUseCase,
  DeliveryReceiptUseCase,
} from './application/delivery-recovery.facade.js';

type DeliveryObservationDependencies = [
  TransactionRunner,
  TenantDatabase,
  DeliveryObservationFacade,
  HistoryAccountsFacade,
  DialogPurgeFence?,
];

export const deliveryRecoveryProviders: Provider[] = [
  DeliveryRecoveryPolicy,
  DeliveryRecoveryOperation,
  DeliveryReadScope,
  DeliveryMutationScope,
  DeliveryAttemptOwner,
  DeliveryRecoveryLookup,
  DeliveryEvidenceOperation,
  DeliveryStatusUseCase,
  DeliveryOriginalOutcomeUseCase,
  DeliveryRetryUseCase,
  DeliveryReconcileUseCase,
  DeliveryReceiptUseCase,
  { provide: DeliveryRetryAuthorization, useExisting: DeliveryRecoveryPolicy },
  { provide: DeliveryRecoveryRepository, useClass: PostgresDeliveryRecovery },
  {
    provide: DeliveryObservationRepository,
    inject: [
      TransactionRunner,
      DATABASE,
      DeliveryObservationFacade,
      HistoryAccountsFacade,
      { token: DialogPurgeFence, optional: true },
    ],
    useFactory: (
      ...[
        transactions,
        database,
        observations,
        accounts,
        purgeFence,
      ]: DeliveryObservationDependencies
    ) =>
      new PostgresDeliveryObservations(
        { transactions, database },
        observations,
        accounts,
        purgeFence,
      ),
  },
  { provide: DeliveryRecoveryFacade, useClass: CurrentDeliveryRecovery },
];
