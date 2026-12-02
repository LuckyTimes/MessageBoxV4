import { DatabaseUnavailableError } from './transaction-runner.js';
import type { TransactionScope, TrustedTenantBinding } from './transaction-scope.js';
import { TenantDatabase, type DatabaseConnection } from './transaction.js';

/** Repositories supply the explicit trusted binding on every resolution. */
export class TenantRepositoryContext {
  constructor(private readonly database: TenantDatabase) {}
  resolve(scope: TransactionScope, binding: TrustedTenantBinding): DatabaseConnection {
    if (!binding.tenantId || !binding.actorId || scope.tenantId !== binding.tenantId)
      throw new DatabaseUnavailableError();
    return this.database.resolve(scope, binding);
  }
}
