import {
  ProvisioningCompletionRegistration,
  ProvisioningCompletionPort,
  ProvisioningCompletionProducer,
  type ProvisioningCompletion,
  type ProvisioningTenant,
} from './platform-provisioning.js';
import type { PlatformControlScope } from './platform-control.js';
import type { TransactionScope } from './transaction-scope.js';
import { PlatformScopeRegistry } from './platform-control.adapter.js';
import { ScopeRegistry } from './transaction.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
interface Relation {
  readonly control: PlatformControlScope;
  readonly binding: ProvisioningTenant;
  pair: Readonly<{ owner: ProvisioningCompletion; access: ProvisioningCompletion }> | undefined;
}
type ProducerKind = 'owner' | 'access';
export class PlatformCompletionRegistry
  implements ProvisioningCompletionRegistration, ProvisioningCompletionPort
{
  private readonly producers = new Map<ProducerKind, ProvisioningCompletionProducer>();
  private readonly relations = new WeakMap<TransactionScope, Relation>();
  private readonly receipts = new WeakMap<
    ProvisioningCompletion,
    Readonly<{ kind: ProducerKind; scope: TransactionScope }>
  >();
  constructor(
    private readonly controls: PlatformScopeRegistry,
    private readonly tenants: ScopeRegistry,
  ) {}
  registerOwner(producer: ProvisioningCompletionProducer): void {
    this.register('owner', producer);
  }
  registerAccess(producer: ProvisioningCompletionProducer): void {
    this.register('access', producer);
  }
  private register(kind: ProducerKind, producer: ProvisioningCompletionProducer): void {
    if (this.producers.has(kind)) throw new DatabaseUnavailableError();
    this.producers.set(kind, producer);
    producer.bindIssuer(
      Object.freeze({
        complete: (scope: TransactionScope): ProvisioningCompletion => {
          this.requireProvisioning(scope);
          const receipt = Object.freeze({});
          this.receipts.set(receipt, { kind, scope });
          return receipt;
        },
      }),
    );
  }
  open(scope: TransactionScope, control: PlatformControlScope, binding: ProvisioningTenant): void {
    this.relations.set(scope, { control, binding, pair: undefined });
  }
  close(scope: TransactionScope): void {
    this.relations.delete(scope);
  }
  requireProvisioning(
    scope: TransactionScope,
  ): ProvisioningTenant & Readonly<{ principalId: string }> {
    const relation = this.relations.get(scope);
    if (!relation) throw new DatabaseUnavailableError();
    const control = this.controls.entry(relation.control);
    const tenant = this.tenants.entry(scope);
    if (
      control.stage !== 'apply' ||
      tenant.checkout !== control.checkout ||
      scope.tenantId !== relation.binding.tenantId ||
      scope.operationId !== relation.binding.operationId ||
      tenant.binding.actorId !== control.principalId
    )
      throw new DatabaseUnavailableError();
    return Object.freeze({ ...relation.binding, principalId: control.principalId });
  }
  async requirePair(
    scope: TransactionScope,
    owner: ProvisioningCompletion,
    access: ProvisioningCompletion,
  ): Promise<void> {
    this.requireProvisioning(scope);
    const ownerRecord = this.receipts.get(owner);
    const accessRecord = this.receipts.get(access);
    const ownerProducer = this.producers.get('owner');
    const accessProducer = this.producers.get('access');
    if (
      ownerRecord?.kind !== 'owner' ||
      accessRecord?.kind !== 'access' ||
      ownerRecord.scope !== scope ||
      accessRecord.scope !== scope ||
      !ownerProducer ||
      !accessProducer
    )
      throw new DatabaseUnavailableError();
    await ownerProducer.revalidate(scope, owner);
    this.requireProvisioning(scope);
    await accessProducer.revalidate(scope, access);
    this.requireProvisioning(scope);
    const relation = this.relations.get(scope);
    if (!relation) throw new DatabaseUnavailableError();
    relation.pair = { owner, access };
    this.controls.entry(relation.control).completionOperationId = relation.binding.operationId;
  }
  async revalidate(scope: TransactionScope): Promise<void> {
    const pair = this.relations.get(scope)?.pair;
    if (!pair) throw new DatabaseUnavailableError();
    await this.requirePair(scope, pair.owner, pair.access);
  }
}
