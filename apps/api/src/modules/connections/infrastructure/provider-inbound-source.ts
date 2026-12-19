import { NativeAccountServiceAdmission } from '#platform/database/native-account-service';
import { AssignedProviderJournals, prepareInboundBootstrap } from './provider-inbound-bootstrap.js';
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { WorkspaceFacade } from '#modules/workspaces';
import {
  InboundServiceProof,
  ProviderInboundSourceFacade,
  ProviderInboundSourceRegistration,
  type InboundServicePrincipal,
  type NativeInboundSource,
  type NativeInboundSourceIssuer,
} from '../application/provider-inbound-source.facade.js';
import { ProviderInboundUnavailableError } from '../domain/provider-inbound.js';
import { CurrentInboundAccounts } from './provider-inbound-accounts.js';
import { captureSourceId, captureSourceSnapshot } from './provider-inbound-source-validation.js';
import { fingerprint } from './provider-inbound-validation.js';

class Proof extends InboundServiceProof {
  protected readonly inboundServiceHandle = true as const;
}
type RegisteredSource = Readonly<{ id: string; source: NativeInboundSource }>;
type ProofState = Readonly<{
  owner: RegisteredSource;
  reference: object;
  principal: InboundServicePrincipal;
}>;
@Injectable()
export class CurrentProviderInboundSource extends ProviderInboundSourceFacade {
  private readonly sources = new Map<string, RegisteredSource>();
  private readonly proofs = new WeakMap<object, ProofState>();
  private sealed = false;
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly accounts: CurrentInboundAccounts,
    private readonly workspaces: WorkspaceFacade,
    private readonly admission: NativeAccountServiceAdmission,
  ) {
    super();
  }
  register(id: string, source: NativeInboundSource): void {
    const sourceId = captureSourceId(id);
    if (
      this.sealed ||
      this.sources.has(sourceId) ||
      [...this.sources.values()].some((entry) => entry.source === source)
    )
      throw new ProviderInboundUnavailableError();
    const owner = Object.freeze({ id: sourceId, source });
    this.sources.set(sourceId, owner);
    const renew = this.admission.registerBootstrap(
      {
        prepare: (reference: object) => {
          this.sealed = true;
          const route = owner.source.resolve(reference);
          return prepareInboundBootstrap({
            route,
            current: (scope) => this.current(scope, owner, reference),
            issue: (scope) => this.issue(scope, owner, reference),
            resolve: (proof) => this.resolve(proof),
            revoke: (proof) => {
              if (!this.owns(proof) || this.proofs.get(proof)?.owner !== owner)
                throw new ProviderInboundUnavailableError();
              this.proofs.delete(proof);
            },
          });
        },
      },
      this.transactions,
    );
    const issuer: NativeInboundSourceIssuer = Object.freeze({
      renew: async (reference: object) => {
        const proof = await renew(reference);
        if (!this.owns(proof)) throw new ProviderInboundUnavailableError();
        return proof;
      },
      issue: (scope: TransactionScope, reference: object) => this.issue(scope, owner, reference),
      revoke: (proof: InboundServiceProof): void => {
        if (this.proofs.get(proof)?.owner !== owner) throw new ProviderInboundUnavailableError();
        this.proofs.delete(proof);
      },
    });
    try {
      source.bindIssuer(issuer);
    } catch (error: unknown) {
      this.sources.delete(sourceId);
      throw error;
    }
  }
  owns(proof: unknown): proof is InboundServiceProof {
    return typeof proof === 'object' && proof !== null && this.proofs.has(proof);
  }
  resolve(proof: unknown): InboundServicePrincipal {
    return this.state(proof).principal;
  }
  async revalidate(scope: TransactionScope, proof: unknown): Promise<InboundServicePrincipal> {
    const state = this.state(proof);
    this.requireLocks(scope, state.principal.origin.tenantId, state.principal.origin.accountId);
    const current = await this.current(scope, state.owner, state.reference);
    if (
      this.state(proof) !== state ||
      fingerprint(current.origin) !== fingerprint(state.principal.origin) ||
      current.runtimeEpoch !== state.principal.runtimeEpoch ||
      current.workspaceRevision !== state.principal.workspaceRevision
    )
      throw new ProviderInboundUnavailableError();
    return state.principal;
  }
  private state(proof: unknown): ProofState {
    const state = this.owns(proof) ? this.proofs.get(proof) : undefined;
    if (
      !state ||
      this.sources.get(state.owner.id) !== state.owner ||
      Date.parse(state.principal.expiresAt) <= Date.now()
    )
      throw new ProviderInboundUnavailableError();
    return state;
  }
  private requireLocks(scope: TransactionScope, tenantId: string, accountId: string): void {
    const tenant = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    const account = this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
    if (
      scope.tenantId !== tenantId ||
      tenant.tenantId !== tenantId ||
      account.tenantId !== tenantId ||
      tenant.actorId !== account.actorId
    )
      throw new ProviderInboundUnavailableError();
  }
  private async current(scope: TransactionScope, owner: RegisteredSource, reference: object) {
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    const source = captureSourceSnapshot(await owner.source.requireCurrent(scope, reference));
    this.requireLocks(scope, source.origin.tenantId, source.origin.accountId);
    const workspace = await this.workspaces.requireActive(scope);
    const current = await this.accounts.capture(scope, source.origin.accountId);
    this.requireLocks(scope, source.origin.tenantId, source.origin.accountId);
    const finalSource = captureSourceSnapshot(await owner.source.requireCurrent(scope, reference));
    this.requireLocks(scope, source.origin.tenantId, source.origin.accountId);
    if (
      fingerprint(finalSource.origin) !== fingerprint(source.origin) ||
      finalSource.runtimeEpoch !== source.runtimeEpoch ||
      workspace.tenantId !== source.origin.tenantId ||
      fingerprint(current.origin) !== fingerprint(source.origin) ||
      Date.parse(source.expiresAt) <= Date.now()
    )
      throw new ProviderInboundUnavailableError();
    return Object.freeze({
      ...source,
      expiresAt:
        Date.parse(finalSource.expiresAt) < Date.parse(source.expiresAt)
          ? finalSource.expiresAt
          : source.expiresAt,
      workspaceRevision: workspace.lifecycleRevision,
    });
  }
  private async issue(scope: TransactionScope, owner: RegisteredSource, reference: object) {
    this.sealed = true;
    if (this.sources.get(owner.id) !== owner) throw new ProviderInboundUnavailableError();
    const current = await this.current(scope, owner, reference);
    const principal: InboundServicePrincipal = Object.freeze({
      ...current,
      kind: 'native_account_service',
      sourceId: owner.id,
      principalId: 'native-account-service:' + randomUUID(),
    });
    const proof = new Proof();
    Object.freeze(proof);
    this.proofs.set(proof, Object.freeze({ owner, reference, principal }));
    return proof;
  }
}

export const inboundSourceProviders = [
  AssignedProviderJournals,
  CurrentProviderInboundSource,
  { provide: ProviderInboundSourceFacade, useExisting: CurrentProviderInboundSource },
  { provide: ProviderInboundSourceRegistration, useExisting: CurrentProviderInboundSource },
];
