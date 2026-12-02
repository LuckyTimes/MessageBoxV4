import { Injectable } from '@nestjs/common';
import type { LocalMutationHeaders } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ContactBindingFacade,
  type ContactBindingCommand,
  type ContactBindingResponse,
  type BindingExecution,
} from './contact-binding.js';
import { prepareContactBinding, captureBindingExecution } from './contact-binding-command.js';
import { ContactBindingOperation } from './contact-binding-operation.js';
import { ContactBindingTransaction, assertBindingPlan } from './contact-binding-transaction.js';

@Injectable()
export class ContactBindingUseCase extends ContactBindingFacade {
  constructor(
    private readonly driver: ContactBindingTransaction,
    private readonly operation: ContactBindingOperation,
    private readonly transactions: TransactionRunner,
  ) {
    super();
  }
  execute(
    headers: LocalMutationHeaders,
    input: ContactBindingCommand,
  ): Promise<ContactBindingResponse> {
    const originalHeaders = Object.freeze({ ...headers });
    const captured = prepareContactBinding(input);
    return this.driver.execute(originalHeaders, captured, (scope, context, execution) =>
      this.operation.execute(scope, context, execution),
    );
  }
  executeInScope(
    scope: TransactionScope,
    context: unknown,
    input: BindingExecution,
  ): Promise<ContactBindingResponse> {
    const captured = captureBindingExecution(input);
    assertBindingPlan(this.transactions, scope, captured);
    return this.operation.execute(scope, context, captured);
  }
}
