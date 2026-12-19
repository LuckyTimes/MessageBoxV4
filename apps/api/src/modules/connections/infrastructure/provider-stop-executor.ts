import { CabinetSsoFacade } from '#modules/integrations';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { SessionLockHandle } from '#platform/database/transaction-scope';
import {
  ProviderAccountLifecycleFacade,
  ProviderStopExecutor,
  type StopExecutionResult,
} from '../application/provider-account-lifecycle.js';
import type { StopSnapshot, StopOutcome } from '../domain/provider-account-lifecycle.js';
import { ProviderDispatchPermits, type StopAdmission } from './provider-dispatch-permit.js';
import { PrivateProviderStopTransport } from './provider-private-stop-transport.js';

@Injectable()
export class ProviderStopDispatch {
  constructor(
    readonly lifecycle: ProviderAccountLifecycleFacade,
    private readonly permits: ProviderDispatchPermits,
    private readonly transport: PrivateProviderStopTransport,
  ) {}
  async execute(
    handle: SessionLockHandle,
    input: StopAdmission,
  ): Promise<
    | Readonly<{ state: 'no_pending' | 'superseded' }>
    | Readonly<{ state: StopOutcome; snapshot: StopSnapshot }>
  > {
    const eligibility = await this.permits.issue(handle, input);
    if (eligibility.state !== 'permitted') return eligibility;
    const result = await this.transport.stop(eligibility.permit, input.signal);
    return {
      state: result.status === 'completed' ? 'completed' : 'unknown',
      snapshot: eligibility.snapshot,
    };
  }
}
@Injectable()
export class CurrentProviderStopExecutor extends ProviderStopExecutor {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly transactions: TransactionRunner,
    private readonly dispatch: ProviderStopDispatch,
  ) {
    super();
  }
  async retry(
    initialProof: object,
    accountId: string,
    signal: AbortSignal,
  ): Promise<StopExecutionResult> {
    const request = this.request(initialProof, accountId, signal);
    return this.transactions.withSessionLocks(request, async (handle) => {
      const dispatched = await this.dispatch.execute(handle, {
        proof: initialProof,
        accountId,
        signal,
      });
      if (!('snapshot' in dispatched)) return dispatched;
      const current = dispatched.snapshot;
      const outcome = dispatched.state;
      const finalProof = initialProof;
      const finalRequest = this.request(finalProof, accountId, signal);
      const applied = await this.transactions.runWithSessionLocks(handle, finalRequest, (scope) =>
        this.dispatch.lifecycle.finish(scope, finalProof, { snapshot: current, outcome }),
      );
      return { state: applied ? outcome : 'superseded' };
    });
  }
  private request(proof: object, accountId: string, signal: AbortSignal): TransactionRequest {
    const authority = this.cabinet?.owns(proof)
      ? this.cabinet.resolve(proof)
      : this.authentication.resolve(proof);
    return {
      admission: proof,
      operationId: randomUUID(),
      signal,
      locks: [
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId: authority.tenantId,
          resourceId: authority.tenantId,
          mode: 'exclusive',
        },
        {
          rank: 20,
          namespace: 'connections-account',
          tenantId: authority.tenantId,
          resourceId: accountId,
          mode: 'exclusive',
        },
      ],
    };
  }
}
