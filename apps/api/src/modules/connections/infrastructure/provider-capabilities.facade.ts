import type { MessageBoxProviderCapabilitiesResponse } from '@app/contracts';
import { ProviderPort } from '../domain/provider-contract.js';
import {
  captureCapabilities,
  projectCapabilities,
  type CapturedCapabilities,
} from './provider-capabilities-projection.js';
import { Injectable } from '@nestjs/common';
import {
  AccessReadFacade,
  TenantInfrastructureFacade,
  type CheckedAccessReadPlan,
} from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ProviderCapabilitiesFacade,
  type ProviderCapabilityResource,
} from '../application/provider-contract.js';
import { ProviderAccountUnavailableError } from '../domain/provider-accounts.js';
import {
  ProviderAccountResourceProducer,
  capabilityResourceRequest,
  type CapabilityResourceLease,
} from './provider-account-resource-producer.js';

interface CapabilityEntry {
  readonly lease: CapabilityResourceLease;
  readonly infrastructure: object;
  readonly plan: object;
  readonly authority: string;
}
function authorityStamp(plan: CheckedAccessReadPlan): string {
  return JSON.stringify({
    ...plan,
    membershipRevision: String(plan.membershipRevision),
    credentialRevision: String(plan.credentialRevision),
    authRevision: String(plan.authRevision),
  });
}
@Injectable()
export class CurrentProviderCapabilities extends ProviderCapabilitiesFacade {
  private readonly predecessors = new WeakMap<object, object>();
  private readonly observations = new WeakMap<
    object,
    { source: object; captured: CapturedCapabilities }
  >();
  private readonly handles = new WeakMap<object, CapabilityEntry>();
  constructor(
    private readonly producer: ProviderAccountResourceProducer,
    private readonly infrastructure: TenantInfrastructureFacade,
    private readonly reads: AccessReadFacade,
    private readonly port: ProviderPort,
  ) {
    super();
  }
  async observe(previous: unknown, signal: AbortSignal): Promise<object> {
    const entry = this.entry(previous);
    if (typeof previous !== 'object' || previous === null)
      throw new ProviderAccountUnavailableError();
    const captured = await captureCapabilities(entry.lease.owner.account, this.port, signal);
    const token = Object.freeze({});
    this.observations.set(token, Object.freeze({ source: previous, captured }));
    return token;
  }
  async project(
    scope: TransactionScope,
    fresh: unknown,
    observation: unknown,
  ): Promise<MessageBoxProviderCapabilitiesResponse> {
    const entry = this.entry(fresh);
    await this.check(scope, entry);
    if (
      typeof fresh !== 'object' ||
      fresh === null ||
      typeof observation !== 'object' ||
      observation === null
    )
      throw new ProviderAccountUnavailableError();
    const record = this.observations.get(observation);
    if (!record || this.predecessors.get(fresh) !== record.source)
      throw new ProviderAccountUnavailableError();
    // Consume and project synchronously under the same tenant and account locks.
    this.observations.delete(observation);
    return projectCapabilities(entry.lease.owner.account, record.captured);
  }
  async open(scope: TransactionScope, admission: unknown, accountId: string): Promise<object> {
    const lease = await this.producer.open(scope, admission, accountId);
    const plan = await this.reads.create(scope, lease.context);
    const infrastructure = await this.infrastructure.resolve(
      scope,
      lease.context,
      lease.proof,
      capabilityResourceRequest,
    );
    const current = await this.reads.revalidate(scope, plan);
    if (!current.isTenantAdmin) throw new ProviderAccountUnavailableError();
    await this.infrastructure.revalidate(scope, infrastructure);
    const entry = Object.freeze({
      lease,
      plan,
      infrastructure,
      authority: authorityStamp(current),
    });
    const handle = Object.freeze({});
    this.handles.set(handle, entry);
    return handle;
  }
  async revalidate(scope: TransactionScope, handle: unknown): Promise<ProviderCapabilityResource> {
    const entry = this.entry(handle);
    await this.check(scope, entry);
    const account = entry.lease.owner.account;
    return Object.freeze({
      accountId: account.id,
      provider: account.provider,
      accountGeneration: account.accountGeneration,
      configVersion: account.configVersion,
      resourceRevision: account.resourceRevision,
      observation:
        account.nativeConnected === null
          ? 'unobserved'
          : account.nativeConnected
            ? 'connected'
            : 'disconnected',
      readiness: 'unknown',
    });
  }
  async refresh(scope: TransactionScope, admission: unknown, previous: unknown): Promise<object> {
    const before = this.entry(previous);
    if (before.lease.scope === scope) throw new ProviderAccountUnavailableError();
    const handle = await this.open(scope, admission, before.lease.owner.account.id);
    const current = this.entry(handle);
    if (
      before.authority !== current.authority ||
      JSON.stringify(before.lease.owner) !== JSON.stringify(current.lease.owner)
    )
      throw new ProviderAccountUnavailableError();
    if (typeof previous !== 'object' || previous === null)
      throw new ProviderAccountUnavailableError();
    this.predecessors.set(handle, previous);
    return handle;
  }
  private entry(handle: unknown): CapabilityEntry {
    if (typeof handle !== 'object' || handle === null) throw new ProviderAccountUnavailableError();
    const entry = this.handles.get(handle);
    if (!entry) throw new ProviderAccountUnavailableError();
    return entry;
  }
  private async check(scope: TransactionScope, entry: CapabilityEntry): Promise<void> {
    if (entry.lease.scope !== scope) throw new ProviderAccountUnavailableError();
    const current = await this.reads.revalidate(scope, entry.plan);
    if (!current.isTenantAdmin || authorityStamp(current) !== entry.authority)
      throw new ProviderAccountUnavailableError();
    await this.infrastructure.revalidate(scope, entry.infrastructure);
  }
}
