import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  InfrastructureProducer,
  InfrastructureUse,
} from '../application/tenant-infrastructure.js';
import {
  InfrastructureUnavailableError,
  encodeInfrastructurePart,
  snapshotInfrastructureFacts,
  sameInfrastructureFacts,
  type InfrastructureFacts,
} from '../domain/tenant-infrastructure.js';

interface ProducerBinding {
  readonly producer: InfrastructureProducer;
  readonly latest: WeakMap<TransactionScope, Map<string, object>>;
  active: boolean;
}
interface ProofEntry {
  readonly owner: ProducerBinding;
  readonly scope: TransactionScope;
  readonly reference: string;
  readonly facts: InfrastructureFacts;
}
@Injectable()
export class TenantInfrastructureProofs {
  private readonly producers = new WeakMap<InfrastructureProducer, ProducerBinding>();
  private readonly entries = new WeakMap<object, ProofEntry>();
  constructor(private readonly transactions: TransactionRunner) {}

  registerProducer(producer: InfrastructureProducer): void {
    if (this.producers.has(producer)) throw new InfrastructureUnavailableError();
    const owner: ProducerBinding = { producer, latest: new WeakMap(), active: false };
    this.producers.set(producer, owner);
    try {
      producer.bindIssuer(
        Object.freeze({
          issue: (scope: TransactionScope, reference: string, facts: InfrastructureFacts): object =>
            this.issue(owner, scope, reference, facts),
        }),
      );
      owner.active = true;
    } catch (error: unknown) {
      this.producers.delete(producer);
      throw error;
    }
  }
  private issue(
    owner: ProducerBinding,
    scope: TransactionScope,
    reference: string,
    value: InfrastructureFacts,
  ): object {
    if (!owner.active || this.producers.get(owner.producer) !== owner)
      throw new InfrastructureUnavailableError();
    encodeInfrastructurePart(reference);
    const facts = snapshotInfrastructureFacts(value);
    this.assertScope(scope, facts);
    const proof = Object.freeze({});
    this.entries.set(proof, Object.freeze({ owner, scope, reference, facts }));
    let latest = owner.latest.get(scope);
    if (!latest) {
      latest = new Map();
      owner.latest.set(scope, latest);
    }
    latest.set(reference, proof);
    return proof;
  }
  facts(scope: TransactionScope, proof: unknown): InfrastructureFacts {
    const entry = this.entry(scope, proof);
    return entry.facts;
  }
  async current(
    scope: TransactionScope,
    proof: unknown,
    use: InfrastructureUse,
  ): Promise<InfrastructureFacts> {
    const entry = this.entry(scope, proof);
    if (use !== entry.facts.use) throw new InfrastructureUnavailableError();
    const current = snapshotInfrastructureFacts(
      await entry.owner.producer.requireCurrent(scope, entry.reference, use),
    );
    this.entry(scope, proof);
    this.assertScope(scope, current);
    if (!sameInfrastructureFacts(entry.facts, current)) throw new InfrastructureUnavailableError();
    return current;
  }
  private entry(scope: TransactionScope, proof: unknown): ProofEntry {
    if (typeof proof !== 'object' || proof === null) throw new InfrastructureUnavailableError();
    const entry = this.entries.get(proof);
    if (entry?.scope !== scope) throw new InfrastructureUnavailableError();
    this.assertScope(scope, entry.facts);
    if (entry.owner.latest.get(scope)?.get(entry.reference) !== proof)
      throw new InfrastructureUnavailableError();
    return entry;
  }
  private assertScope(scope: TransactionScope, facts: InfrastructureFacts): void {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    if (binding.tenantId !== facts.tenantId || binding.actorId !== facts.actorUserId)
      throw new InfrastructureUnavailableError();
    if (facts.binding === 'subject') {
      this.transactions.assertActive(scope, {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: binding.tenantId,
        resourceId: facts.subjectId,
        mode: facts.use === 'read' ? 'shared' : 'exclusive',
      });
      return;
    }
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: binding.tenantId,
      resourceId: facts.accountId,
      mode: 'shared',
    });
  }
}
