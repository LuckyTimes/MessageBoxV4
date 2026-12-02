import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  MessageBoxWorkspaceLifecycleParams,
  MessageBoxChangeWorkspaceLifecycleRequest,
  MessageBoxWorkspaceLifecycleResponse,
  MessageBoxChangeWorkspaceLifecycleResponse,
} from '@app/contracts';
import { PlatformAuthenticationFacade, type PlatformAuthHeaders } from '#modules/identity';
import { PlatformPermissionFacade } from '#modules/access';
import { WorkspaceFacade } from '#modules/workspaces';
import {
  PlatformWorkspaceLifecycleWorkflow,
  PlatformWorkspaceLifecycleRegistration,
  PlatformWorkspaceLifecyclePort,
  PlatformWorkspaceLifecycleScopePort,
  type PlatformWorkspaceInvocation,
} from '#platform/database/platform-workspace-lifecycle';
import type { PlatformControlScope } from '#platform/database/platform-control';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { DomainError } from '#shared/domain/domain-error';

class InvalidLifecycleRequest extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid workspace lifecycle request');
  }
}
type LifecycleResult =
  MessageBoxWorkspaceLifecycleResponse | MessageBoxChangeWorkspaceLifecycleResponse;
interface Intent {
  readonly invocation: PlatformWorkspaceInvocation;
  readonly change: MessageBoxChangeWorkspaceLifecycleRequest | null;
  result?: LifecycleResult;
}

@Injectable()
export class ManageWorkspaceLifecycleWorkflow extends PlatformWorkspaceLifecycleWorkflow {
  private readonly intents = new WeakMap<object, Intent>();
  constructor(
    private readonly workspace: WorkspaceFacade,
    private readonly permissions: PlatformPermissionFacade,
    private readonly scopes: PlatformWorkspaceLifecycleScopePort,
  ) {
    super();
  }

  create(
    admission: unknown,
    tenantId: string,
    change: MessageBoxChangeWorkspaceLifecycleRequest | null,
  ): object {
    const intent = Object.freeze({});
    const operation =
      change === null
        ? 'workspace_lifecycle_read'
        : change.targetState === 'active'
          ? 'workspace_resume'
          : 'workspace_suspend';
    this.intents.set(intent, {
      invocation: Object.freeze({ admission, tenantId, operation }),
      change: change === null ? null : Object.freeze({ ...change }),
    });
    return intent;
  }
  release(intent: object): void {
    this.intents.delete(intent);
  }
  resolve(intent: unknown): PlatformWorkspaceInvocation {
    return this.require(intent).invocation;
  }
  async authorize(control: PlatformControlScope, intent: unknown): Promise<void> {
    const { invocation } = this.require(intent);
    const permission = await this.permissions.authorize(control, invocation.admission, {
      operation: invocation.operation,
      tenantId: invocation.tenantId,
    });
    const current = await this.permissions.revalidate(control, permission);
    if (
      current.tenantId !== invocation.tenantId ||
      current.operation !== invocation.operation ||
      current.principalId !== control.principalId
    )
      throw new DatabaseUnavailableError();
  }
  async apply(
    control: PlatformControlScope,
    tenant: TransactionScope,
    intent: unknown,
  ): Promise<void> {
    const request = this.require(intent);
    const scope = this.scopes.requireLifecycle(tenant);
    if (
      scope.operation !== request.invocation.operation ||
      scope.principalId !== control.principalId ||
      scope.tenantId !== request.invocation.tenantId ||
      tenant.tenantId !== request.invocation.tenantId
    )
      throw new DatabaseUnavailableError();
    if (request.change === null) {
      request.result = project(await this.workspace.getLifecycle(tenant));
      return;
    }
    const result = await this.workspace.changeState(tenant, request.change);
    request.result = MessageBoxChangeWorkspaceLifecycleResponse.parse({
      workspace: project(result.workspace),
      changed: result.changed,
    });
  }
  completed(intent: object): LifecycleResult {
    const result = this.require(intent).result;
    if (!result) throw new DatabaseUnavailableError();
    return result;
  }
  private require(intent: unknown): Intent {
    const value =
      typeof intent === 'object' && intent !== null ? this.intents.get(intent) : undefined;
    if (!value) throw new DatabaseUnavailableError();
    return value;
  }
}
function project(
  workspace: Awaited<ReturnType<WorkspaceFacade['getLifecycle']>>,
): MessageBoxWorkspaceLifecycleResponse {
  return MessageBoxWorkspaceLifecycleResponse.parse({
    id: workspace.id,
    displayName: workspace.displayName,
    state: workspace.state,
    lifecycleRevision: workspace.lifecycleRevision,
    createdAt: workspace.createdAt,
    updatedAt: workspace.updatedAt,
  });
}

@Injectable()
export class ManageWorkspaceLifecycleRegistration implements OnModuleInit {
  constructor(
    private readonly workflow: ManageWorkspaceLifecycleWorkflow,
    private readonly registration: PlatformWorkspaceLifecycleRegistration,
  ) {}
  onModuleInit(): void {
    this.registration.registerWorkflow(this.workflow);
  }
}

export type ManageWorkspaceLifecycleInput = Readonly<{
  method: 'read' | 'change';
  workspaceId: unknown;
  body?: unknown;
  headers: PlatformAuthHeaders;
}>;

@Injectable()
export class ManageWorkspaceLifecycleUseCase {
  constructor(
    private readonly workflow: ManageWorkspaceLifecycleWorkflow,
    private readonly executor: PlatformWorkspaceLifecyclePort,
    private readonly authentication: PlatformAuthenticationFacade,
  ) {}
  async execute(
    input: ManageWorkspaceLifecycleInput,
    signal?: AbortSignal,
  ): Promise<LifecycleResult> {
    const params = MessageBoxWorkspaceLifecycleParams.safeParse({ workspaceId: input.workspaceId });
    if (!params.success) throw new InvalidLifecycleRequest();
    const change = input.method === 'read' ? null : this.parseChange(input.body);
    const admission =
      input.method === 'read'
        ? await this.authentication.verifyRead(input.headers, signal)
        : await this.authentication.verifyRequest(input.headers, signal);
    const intent = this.workflow.create(admission, params.data.workspaceId, change);
    try {
      await this.executor.execute(intent, signal);
      return this.workflow.completed(intent);
    } finally {
      this.workflow.release(intent);
    }
  }
  private parseChange(input: unknown): MessageBoxChangeWorkspaceLifecycleRequest {
    const parsed = MessageBoxChangeWorkspaceLifecycleRequest.safeParse(input);
    if (!parsed.success) throw new InvalidLifecycleRequest();
    return parsed.data;
  }
}
