import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessContextResolver } from '../application/access-context.js';
import { AccessReadFacade } from '../application/access-read-plan.js';
import {
  TenantInfrastructureFacade,
  type TenantInfrastructureRegistration,
  type InfrastructureProducer,
} from '../application/tenant-infrastructure.js';
import {
  InfrastructureUnavailableError,
  scopedInfrastructureIdentity,
  snapshotInfrastructureRequest,
  type InfrastructureIdentity,
  type InfrastructureRequest,
} from '../domain/tenant-infrastructure.js';
import { TenantInfrastructureProofs } from './tenant-infrastructure-proof.js';

interface HandleEntry {
  readonly scope: TransactionScope;
  readonly context: unknown;
  readonly proof: unknown;
  readonly request: InfrastructureRequest;
  readonly plan: object;
}
@Injectable()
export class CurrentTenantInfrastructure
  extends TenantInfrastructureFacade
  implements TenantInfrastructureRegistration
{
  private readonly handles = new WeakMap<object, HandleEntry>();
  constructor(
    private readonly contexts: AccessContextResolver,
    private readonly reads: AccessReadFacade,
    private readonly proofs: TenantInfrastructureProofs,
  ) {
    super();
  }
  registerProducer(producer: InfrastructureProducer): void {
    this.proofs.registerProducer(producer);
  }
  async resolve(
    scope: TransactionScope,
    context: unknown,
    proof: unknown,
    request: InfrastructureRequest,
  ): Promise<object> {
    const input = snapshotInfrastructureRequest(request);
    this.proofs.facts(scope, proof);
    const entry = Object.freeze({
      scope,
      context,
      proof,
      request: input,
      plan: await this.reads.create(scope, context),
    });
    await this.check(entry);
    const handle = Object.freeze({});
    this.handles.set(handle, entry);
    return handle;
  }
  async revalidate(scope: TransactionScope, handle: unknown): Promise<InfrastructureIdentity> {
    if (typeof handle !== 'object' || handle === null) throw new InfrastructureUnavailableError();
    const entry = this.handles.get(handle);
    if (entry?.scope !== scope) throw new InfrastructureUnavailableError();
    return this.check(entry);
  }
  private async check(entry: HandleEntry): Promise<InfrastructureIdentity> {
    const before = await this.proofs.current(entry.scope, entry.proof, entry.request.use);
    const plan = await this.reads.revalidate(entry.scope, entry.plan);
    const authority = await this.contexts.current(entry.scope, entry.context, 'shared');
    await this.proofs.current(entry.scope, entry.proof, entry.request.use);
    await this.reads.revalidate(entry.scope, entry.plan);
    const final = await this.contexts.current(entry.scope, entry.context, 'shared');
    const current = await this.proofs.current(entry.scope, entry.proof, entry.request.use);
    this.proofs.facts(entry.scope, entry.proof);
    if (
      plan.actorUserId !== current.actorUserId ||
      plan.tenantId !== current.tenantId ||
      authority.workspace.namespaceId !== before.namespaceId ||
      final.workspace.namespaceId !== current.namespaceId
    )
      throw new InfrastructureUnavailableError();
    const request = entry.request;
    if (request.kind !== current.kind || request.localId !== current.localId)
      throw new InfrastructureUnavailableError();
    return scopedInfrastructureIdentity(current, plan);
  }
}
