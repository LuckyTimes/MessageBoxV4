import { PlatformSessionReadPort } from './platform-provisioning.js';
import { PlatformCompletionRegistry } from './platform-completion.adapter.js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  IdentityPlatformVerifier,
  PlatformProvisioningPermission,
  PlatformProvisioningWorkflow,
  PlatformProvisioningPort,
  PlatformIdentityRegistration,
  PlatformPermissionRegistration,
  PlatformProvisioningRegistration,
  type ProvisioningTenant,
} from './platform-provisioning.js';
import type { PlatformControlScope } from './platform-control.js';
import {
  PlatformScopeRegistry,
  provisioningLocks,
  platformPrincipalLock,
} from './platform-control.adapter.js';
import { Checkout, DatabasePool, ScopeRegistry } from './transaction.js';
import { executeControlWrite } from './control-write.transaction.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import { normalizeLocks, PostgresAdvisoryLocks } from './advisory-lock.adapter.js';
import type { TransactionScope } from './transaction-scope.js';

export class PinnedPlatformWorkflows
  implements
    PlatformIdentityRegistration,
    PlatformPermissionRegistration,
    PlatformProvisioningRegistration
{
  private verifier: IdentityPlatformVerifier | undefined;
  private permission: PlatformProvisioningPermission | undefined;
  private workflow: PlatformProvisioningWorkflow | undefined;
  registerIdentityVerifier(value: IdentityPlatformVerifier): void {
    if (this.verifier) throw new DatabaseUnavailableError();
    this.verifier = value;
  }
  registerPermission(value: PlatformProvisioningPermission): void {
    if (this.permission) throw new DatabaseUnavailableError();
    this.permission = value;
  }
  registerWorkflow(value: PlatformProvisioningWorkflow): void {
    if (this.workflow) throw new DatabaseUnavailableError();
    this.workflow = value;
  }
  requireVerifier(): IdentityPlatformVerifier {
    if (!this.verifier) throw new DatabaseUnavailableError();
    return this.verifier;
  }
  require(): Readonly<{
    verifier: IdentityPlatformVerifier;
    permission: PlatformProvisioningPermission;
    workflow: PlatformProvisioningWorkflow;
  }> {
    if (!this.verifier || !this.permission || !this.workflow) throw new DatabaseUnavailableError();
    return { verifier: this.verifier, permission: this.permission, workflow: this.workflow };
  }
}
const invocationSchema = z.strictObject({
  principalId: z.uuid(),
  sessionDigest: z.string().regex(/^[0-9a-f]{64}$/),
  deploymentId: z.string().min(1).max(128),
  intentKey: z.string().min(1).max(128),
});
const tenantSchema = z.strictObject({
  operationId: z.uuid(),
  tenantId: z.uuid(),
  ownerId: z.uuid(),
});
export class PostgresPlatformProvisioning extends PlatformProvisioningPort {
  private readonly locks = new PostgresAdvisoryLocks();
  constructor(
    private readonly pool: DatabasePool,
    private readonly controls: PlatformScopeRegistry,
    private readonly tenants: ScopeRegistry,
    private readonly services: Readonly<{
      workflows: PinnedPlatformWorkflows;
      completions: PlatformCompletionRegistry;
    }>,
  ) {
    super();
  }
  reserve(intent: unknown, signal?: AbortSignal): Promise<void> {
    return this.execute('reserve', intent, signal);
  }
  apply(intent: unknown, signal?: AbortSignal): Promise<void> {
    return this.execute('apply', intent, signal);
  }
  private async execute(
    stage: 'reserve' | 'apply',
    intent: unknown,
    signal?: AbortSignal,
  ): Promise<void> {
    const { verifier, permission, workflow } = this.services.workflows.require();
    const invocation = workflow.resolve(intent);
    const parsed = invocationSchema.safeParse({
      ...verifier.resolve(invocation.admission),
      deploymentId: invocation.deploymentId,
      intentKey: invocation.intentKey,
    });
    if (!parsed.success) throw new DatabaseUnavailableError();
    const value = parsed.data;
    const deadline = performance.now() + 5000;
    await executeControlWrite(this.pool, 5000, signal, async (checkout) => {
      await this.locks.acquire(checkout.client, provisioningLocks(value), {
        session: false,
        signal: checkout.controller.signal,
        deadline: Math.min(deadline, performance.now() + 1000),
      });
      const scope = this.controls.open(
        {
          checkout,
          signal: checkout.controller.signal,
          deadline,
          ...value,
          stage,
          completionOperationId: null,
          ledgerCompleted: false,
          reservation: null,
        },
        randomUUID(),
      );
      try {
        await verifier.revalidate(scope, invocation.admission);
        await permission.requireProvisioning(scope, invocation.admission);
        if (stage === 'reserve') await workflow.reserve(scope, intent);
        else await this.applyTenant(checkout, scope, intent, workflow);
        await verifier.revalidate(scope, invocation.admission);
        await permission.requireProvisioning(scope, invocation.admission);
        this.controls.entry(scope);
      } finally {
        this.controls.close(scope);
      }
    });
  }
  private async applyTenant(
    checkout: Checkout,
    control: PlatformControlScope,
    intent: unknown,
    workflow: PlatformProvisioningWorkflow,
  ): Promise<void> {
    const candidate = await workflow.prepare(control, intent);
    if (candidate === null) {
      if (this.controls.entry(control).reservation?.state !== 'completed')
        throw new DatabaseUnavailableError();
      return;
    }
    const binding = this.requireReservedTenant(control, candidate);
    const scope = await this.openTenant(checkout, control, binding);
    const entry = this.controls.entry(control);
    this.services.completions.open(scope, control, binding);
    try {
      await workflow.apply(control, scope, intent);
      await this.services.completions.revalidate(scope);
      if (!entry.ledgerCompleted) throw new DatabaseUnavailableError();
      this.tenants.entry(scope);
    } finally {
      this.services.completions.close(scope);
      this.tenants.close(scope);
      await checkout.client.query("SELECT set_config('messagebox.tenant_id','',true)");
    }
  }
  private requireReservedTenant(
    control: PlatformControlScope,
    candidate: ProvisioningTenant,
  ): ProvisioningTenant {
    const parsed = tenantSchema.safeParse(candidate);
    if (!parsed.success) throw new DatabaseUnavailableError();
    const reserved = this.controls.entry(control).reservation;
    if (
      reserved?.state !== 'reserved' ||
      reserved.tenantId !== parsed.data.tenantId ||
      reserved.ownerId !== parsed.data.ownerId ||
      reserved.operationId !== parsed.data.operationId
    )
      throw new DatabaseUnavailableError();
    return parsed.data;
  }
  private async openTenant(
    checkout: Checkout,
    control: PlatformControlScope,
    binding: ProvisioningTenant,
  ): Promise<TransactionScope> {
    const entry = this.controls.entry(control);
    const scope: TransactionScope = Object.freeze({
      tenantId: binding.tenantId,
      operationId: binding.operationId,
      locks: Object.freeze([
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId: binding.tenantId,
          resourceId: binding.tenantId,
          mode: 'exclusive',
        },
      ] as const),
    });
    await this.locks.acquire(checkout.client, normalizeLocks(scope.locks, scope.tenantId), {
      session: false,
      signal: entry.signal,
      deadline: Math.min(entry.deadline, performance.now() + 1000),
    });
    await checkout.client.query(
      "SELECT set_config('messagebox.tenant_id',$1,true),set_config('messagebox.control_purpose','',true)",
      [scope.tenantId],
    );
    this.tenants.register(scope, {
      checkout,
      binding: { tenantId: scope.tenantId, actorId: entry.principalId },
      signal: entry.signal,
      deadline: entry.deadline,
      childActive: false,
    });
    return scope;
  }
}

export class PostgresPlatformSessionRead extends PlatformSessionReadPort {
  private readonly locks = new PostgresAdvisoryLocks();
  constructor(
    private readonly pool: DatabasePool,
    private readonly controls: PlatformScopeRegistry,
    private readonly workflows: PinnedPlatformWorkflows,
  ) {
    super();
  }
  async verify(proof: unknown, signal?: AbortSignal): Promise<void> {
    const verifier = this.workflows.requireVerifier();
    const parsed = z
      .strictObject({ principalId: z.uuid(), sessionDigest: z.string().regex(/^[0-9a-f]{64}$/) })
      .safeParse(verifier.resolve(proof));
    if (!parsed.success) throw new DatabaseUnavailableError();
    const value = parsed.data;
    const deadline = performance.now() + 5000;
    await executeControlWrite(this.pool, 5000, signal, async (checkout) => {
      await this.locks.acquire(checkout.client, platformPrincipalLock(value.principalId), {
        session: false,
        signal: checkout.controller.signal,
        deadline: Math.min(deadline, performance.now() + 1000),
      });
      const scope = this.controls.open(
        {
          checkout,
          signal: checkout.controller.signal,
          deadline,
          ...value,
          stage: 'session-read',
          deploymentId: '',
          intentKey: '',
          completionOperationId: null,
          ledgerCompleted: false,
          reservation: null,
        },
        randomUUID(),
      );
      try {
        await verifier.revalidate(scope, proof);
        this.controls.entry(scope);
      } finally {
        this.controls.close(scope);
      }
    });
  }
}
