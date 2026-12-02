import { Injectable } from '@nestjs/common';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { CurrentLocalAuthentication } from './local-auth.facade.js';
import { LocalOriginalSessionReader } from './local-auth.js';
import {
  LocalAuthenticationUnavailableError,
  type LocalOriginalSessionReference,
} from '../domain/local-auth.js';

/** Separate background provenance. resolve() is provisional until T10 revalidation succeeds. */
export abstract class LocalOriginalSessionFacade {
  abstract capture(
    scope: TransactionScope,
    mutationProof: unknown,
  ): Promise<LocalOriginalSessionReference>;
  abstract recover(reference: unknown): object;
  abstract owns(proof: unknown): boolean;
  abstract resolve(proof: unknown): TrustedTenantBinding;
  abstract revalidate(scope: TransactionScope, proof: unknown): Promise<void>;
}

@Injectable()
export class CurrentLocalOriginalSession extends LocalOriginalSessionFacade {
  private readonly proofs = new WeakMap<object, LocalOriginalSessionReference>();
  constructor(
    private readonly authentication: CurrentLocalAuthentication,
    private readonly reader: LocalOriginalSessionReader,
    private readonly runner: TransactionRunner,
  ) {
    super();
  }

  async capture(
    scope: TransactionScope,
    mutationProof: unknown,
  ): Promise<LocalOriginalSessionReference> {
    const evidence = await this.authentication.captureOriginalEvidence(scope, mutationProof);
    this.requireScope(scope, { tenantId: evidence.tenantId, actorId: evidence.userId });
    return this.reader.seal(evidence);
  }

  recover(reference: unknown): object {
    const parsed = this.reader.parse(reference);
    const proof = Object.freeze({});
    this.proofs.set(proof, parsed);
    return proof;
  }

  owns(proof: unknown): boolean {
    return typeof proof === 'object' && proof !== null && this.proofs.has(proof);
  }

  resolve(proof: unknown): TrustedTenantBinding {
    const reference = this.reference(proof);
    return Object.freeze({ tenantId: reference.tenantId, actorId: reference.userId });
  }

  async revalidate(scope: TransactionScope, proof: unknown): Promise<void> {
    const reference = this.reference(proof);
    const binding = this.resolve(proof);
    this.requireScope(scope, binding);
    const current = await this.reader.findOriginal(scope, binding, reference);
    this.requireScope(scope, binding);
    if (!current?.isUnexpired) throw new LocalAuthenticationUnavailableError();
    await this.authentication.revalidateOriginalEvidence(scope, current.session);
    this.requireScope(scope, binding);
  }

  private reference(proof: unknown): LocalOriginalSessionReference {
    if (typeof proof !== 'object' || proof === null)
      throw new LocalAuthenticationUnavailableError();
    const reference = this.proofs.get(proof);
    if (!reference) throw new LocalAuthenticationUnavailableError();
    return reference;
  }

  private requireScope(scope: TransactionScope, expected: TrustedTenantBinding): void {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: expected.tenantId,
      resourceId: expected.tenantId,
      mode: 'shared',
    });
    if (binding.tenantId !== expected.tenantId || binding.actorId !== expected.actorId)
      throw new LocalAuthenticationUnavailableError();
  }
}
