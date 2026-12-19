import { CabinetSsoFacade } from '#modules/integrations';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade } from '#modules/identity';
import { TransactionRunner, type TransactionRequest } from '#platform/database/transaction-runner';
import type { SessionLockHandle } from '#platform/database/transaction-scope';
import { ProviderAccountLifecycleFacade } from '../application/provider-account-lifecycle.js';
import type { StopSnapshot } from '../domain/provider-account-lifecycle.js';
import { ProviderAccountUnavailableError } from '../domain/provider-accounts.js';
import { ProviderStopObservation, stopBinding } from './provider-stop-observation.js';

export type StopAdmission = Readonly<{
  proof: object;
  accountId: string;
  signal: AbortSignal;
}>;
type Eligibility =
  | Readonly<{ state: 'permitted'; permit: object; snapshot: StopSnapshot }>
  | Readonly<{ state: 'unknown' | 'unsupported'; snapshot: StopSnapshot }>
  | Readonly<{ state: 'no_pending' | 'superseded' }>;
@Injectable()
export class ProviderDispatchPermits {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  private readonly entries = new WeakMap<
    object,
    Readonly<{
      handle: SessionLockHandle;
      snapshot: StopSnapshot;
      selectionVersion: number | undefined;
    }>
  >();
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly lifecycle: ProviderAccountLifecycleFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly observation: ProviderStopObservation,
  ) {}
  async issue(handle: SessionLockHandle, input: StopAdmission): Promise<Eligibility> {
    const snapshot = await this.current(handle, input, input.proof);
    if (!snapshot) return { state: 'no_pending' };
    const support = snapshot.account.nativeBinding
      ? await this.observation.support(stopBinding(snapshot), input.signal)
      : { supported: false, selectionVersion: undefined };
    const proof = input.proof;
    const fresh = await this.current(handle, input, proof);
    if (!fresh || JSON.stringify(snapshot) !== JSON.stringify(fresh))
      return { state: 'superseded' };
    if (!support?.supported)
      return { state: support?.supported === false ? 'unsupported' : 'unknown', snapshot: fresh };
    this.transactions.assertSessionActive(handle);
    if (input.signal.aborted) throw new ProviderAccountUnavailableError();
    const permit = Object.freeze({});
    this.entries.set(
      permit,
      Object.freeze({
        handle,
        snapshot: fresh,
        selectionVersion: support.selectionVersion,
      }),
    );
    return { state: 'permitted', permit, snapshot: fresh };
  }
  consume(
    permit: object,
  ): Readonly<{ snapshot: StopSnapshot; selectionVersion: number | undefined }> {
    const entry = this.entries.get(permit);
    if (!entry) throw new ProviderAccountUnavailableError();
    this.entries.delete(permit);
    this.transactions.assertSessionActive(entry.handle);
    return { snapshot: entry.snapshot, selectionVersion: entry.selectionVersion };
  }
  private current(handle: SessionLockHandle, input: StopAdmission, proof: object) {
    const authority = this.cabinet?.owns(proof)
      ? this.cabinet.resolve(proof)
      : this.authentication.resolve(proof);
    const request: TransactionRequest = {
      admission: proof,
      operationId: randomUUID(),
      signal: input.signal,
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
          resourceId: input.accountId,
          mode: 'exclusive',
        },
      ],
    };
    return this.transactions.runWithSessionLocks(handle, request, (scope) =>
      this.lifecycle.open(scope, proof, input.accountId),
    );
  }
}
