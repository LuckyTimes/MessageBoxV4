import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';

export type AccountLogInput = Readonly<{
  accountId: string;
  operation:
    | 'account_create'
    | 'account_update'
    | 'account_delete'
    | 'message_history'
    | 'message_live'
    | 'message_status'
    | 'account_state'
    | 'auth_command'
    | 'account_stop'
    | 'media_load'
    | 'pipeline_refresh'
    | 'pipeline_events'
    | 'pipeline_ack'
    | 'pipeline_media';
  direction: 'system' | 'inbound' | 'outbound';
  outcome: 'info' | 'success' | 'error' | 'pending';
  level: 'info' | 'warning' | 'error';
  code: string | null;
  httpStatus: number | null;
  dedupe: string | null;
  throttle: boolean;
}>;
export abstract class AuditAccountLogWriter {
  /** Stage optional diagnostics after the caller has verified current account ownership. */
  abstract stage(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    input: AccountLogInput,
  ): Promise<AccountLogStageOutcome | 'failed_safe'>;
}

export type AccountLogStageOutcome = 'staged' | 'duplicate_staged' | 'throttled' | 'invalid_input';

/** Internal storage only. Caller must prove account ownership and hold the account write lock. */
export abstract class AccountLogStoragePort {
  abstract append(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    input: AccountLogInput,
  ): Promise<AccountLogStageOutcome>;
}

@Injectable()
export class StageAccountLog extends AuditAccountLogWriter {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly storage: AccountLogStoragePort,
  ) {
    super();
  }

  async stage(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    input: AccountLogInput,
  ): Promise<AccountLogStageOutcome | 'failed_safe'> {
    const result = await this.transactions.withSavepoint(scope, (child) =>
      this.storage.append(child, binding, input),
    );
    return result.status === 'staged' ? result.value : 'failed_safe';
  }
}
