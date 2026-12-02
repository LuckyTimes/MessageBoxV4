import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { WorkspaceFacade } from '#modules/workspaces';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { ProviderReceiptAdmissionVerifier } from '#platform/database/tenant-admission';
import type {
  TransactionScope,
  TrustedTenantBinding,
  LockKey,
} from '#platform/database/transaction-scope';
import {
  ProviderReceiptAuthority,
  ProviderReceiptAuthenticationError,
  type ProviderReceiptRequest,
  type ProviderReceiptPlan,
  type CheckedProviderReceipt,
} from '../application/provider-receipt-authority.js';
import { ConnectionFacade } from '../application/provider-accounts.js';
import {
  ProviderAccountUnavailableError,
  type ProviderAccount,
  type NativeAccountBinding,
} from '../domain/provider-accounts.js';
import { ProviderReceiptAuthentication } from './provider-receipt-authentication.js';

function receiptPlan(
  value: ReturnType<ProviderReceiptAuthentication['read']>,
): ProviderReceiptPlan {
  const { tenantId, accountId } = value.key;
  const locks = [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    { rank: 20, namespace: 'connections-account', tenantId, resourceId: accountId, mode: 'shared' },
    {
      rank: 40,
      namespace: 'messaging-provider-read-peer',
      tenantId,
      resourceId: JSON.stringify([accountId, value.claims.peer_id]),
      mode: value.claims.operation === 'receipt' ? 'exclusive' : 'shared',
    },
  ] as const;
  return Object.freeze({
    tenantId,
    accountId,
    operationId: 'provider-receipt:' + value.claims.operation,
    locks: Object.freeze(locks.map((lock) => Object.freeze(lock))),
    dbOnlyAttempts: 1,
  });
}
function requireExactLock(actual: LockKey | undefined, required: LockKey): void {
  if (
    actual?.namespace !== required.namespace ||
    actual.mode !== required.mode ||
    actual.rank !== required.rank ||
    actual.tenantId !== required.tenantId ||
    actual.resourceId !== required.resourceId
  )
    throw new ProviderReceiptAuthenticationError();
}
function currentNative(
  account: ProviderAccount | null,
  value: ReturnType<ProviderReceiptAuthentication['read']>,
): NativeAccountBinding {
  if (
    !account?.nativeBinding ||
    account.id !== value.key.accountId ||
    account.tenantId !== value.key.tenantId ||
    !account.enabled ||
    account.archived ||
    account.provider !== value.key.provider ||
    String(account.accountGeneration) !== value.claims.account_generation
  )
    throw new ProviderAccountUnavailableError();
  return account.nativeBinding;
}
function requireNativeBinding(
  native: NativeAccountBinding,
  key: ReturnType<ProviderReceiptAuthentication['read']>['key'],
): void {
  if (
    native.connectorId !== key.connectorId ||
    native.companyId !== key.companyId ||
    native.nativeAccountId !== key.nativeAccountId ||
    native.profile !== key.profile ||
    native.credentialRef !== key.credentialRef
  )
    throw new ProviderAccountUnavailableError();
}
@Injectable()
export class CurrentProviderReceiptAuthority extends ProviderReceiptAuthority {
  private readonly scopes = new WeakMap<object, TransactionScope>();
  constructor(
    private readonly authentication: ProviderReceiptAuthentication,
    private readonly transactions: TransactionRunner,
    private readonly connections: ConnectionFacade,
    private readonly workspaces: WorkspaceFacade,
  ) {
    super();
  }
  authenticate(request: ProviderReceiptRequest): object {
    return this.authentication.authenticate(request);
  }
  plan(proof: unknown): ProviderReceiptPlan {
    const value = this.authentication.read(proof);
    if (!this.authentication.owns(proof) || this.scopes.has(proof))
      throw new ProviderReceiptAuthenticationError();
    return receiptPlan(value);
  }
  verifier(): ProviderReceiptAdmissionVerifier {
    return Object.freeze({
      owns: (proof: unknown): boolean => this.authentication.owns(proof),
      resolve: (proof: unknown): TrustedTenantBinding => {
        const plan = this.plan(proof);
        return {
          tenantId: plan.tenantId,
          actorId: 'provider-receipt:' + this.authentication.read(proof).key.keyId,
        };
      },
      revalidate: async (scope: TransactionScope, proof: unknown): Promise<void> => {
        await this.revalidate(scope, proof, this.authentication.read(proof).claims.operation);
      },
    });
  }
  private bind(scope: TransactionScope, proof: unknown): void {
    const value = this.authentication.read(proof);
    const plan = receiptPlan(value);
    if (
      !this.authentication.owns(proof) ||
      scope.operationId !== plan.operationId ||
      scope.tenantId !== plan.tenantId ||
      scope.locks.length !== plan.locks.length
    )
      throw new ProviderReceiptAuthenticationError();
    for (const required of plan.locks) {
      const actual = scope.locks.find((lock) => lock.rank === required.rank);
      requireExactLock(actual, required);
      const binding = this.transactions.assertActive(scope, required);
      if (binding.actorId !== 'provider-receipt:' + value.key.keyId)
        throw new ProviderReceiptAuthenticationError();
    }
    const bound = this.scopes.get(proof);
    if (bound && bound !== scope) throw new ProviderReceiptAuthenticationError();
    this.scopes.set(proof, scope);
  }
  async revalidate(
    scope: TransactionScope,
    proof: unknown,
    purpose: 'scope' | 'receipt',
  ): Promise<CheckedProviderReceipt> {
    const value = this.authentication.read(proof);
    if (value.claims.operation !== purpose) throw new ProviderReceiptAuthenticationError();
    this.bind(scope, proof);
    await this.workspaces.requireActive(scope);
    const account = await this.connections.findCurrent(scope, value.key.accountId);
    const native = currentNative(account, value);
    requireNativeBinding(native, value.key);
    await this.workspaces.requireActive(scope);
    this.bind(scope, proof);
    const nativeIdentityFingerprint = createHash('sha256')
      .update(
        JSON.stringify([
          value.key.provider,
          native.connectorId,
          native.companyId,
          native.nativeAccountId,
          native.profile,
        ]),
      )
      .digest('hex');
    return Object.freeze({
      purpose,
      tenantId: value.key.tenantId,
      accountId: value.key.accountId,
      nativeIdentityFingerprint,
      claims: value.claims,
    });
  }
}
