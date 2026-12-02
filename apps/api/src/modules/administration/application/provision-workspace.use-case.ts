import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  MessageBoxProvisionWorkspaceRequest,
  MessageBoxProvisionWorkspaceResponse,
} from '@app/contracts';
import {
  InitialOwnerFacade,
  PlatformAuthenticationFacade,
  type PlatformAuthHeaders,
} from '#modules/identity';
import { ProvisioningAccessFacade } from '#modules/access';
import {
  WorkspaceFacade,
  WorkspacesProvisioningFacade,
  type ProvisionWorkspaceInput,
  type ProvisionWorkspaceOutcome,
} from '#modules/workspaces';
import { AppConfig } from '#platform/config/app-config';
import {
  PlatformProvisioningWorkflow,
  PlatformProvisioningRegistration,
  PlatformProvisioningPort,
  type ProvisioningInvocation,
  type ProvisioningTenant,
} from '#platform/database/platform-provisioning';
import type { PlatformControlScope } from '#platform/database/platform-control';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { DomainError } from '#shared/domain/domain-error';

class InvalidProvisioningCommand extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid provisioning request');
  }
}
interface Intent {
  readonly admission: unknown;
  readonly deploymentId: string;
  readonly input: ProvisionWorkspaceInput;
  readonly owner: object;
  result?: ProvisionWorkspaceOutcome;
}

@Injectable()
export class ProvisionWorkspaceWorkflow extends PlatformProvisioningWorkflow {
  private readonly intents = new WeakMap<object, Intent>();
  constructor(
    private readonly ledger: WorkspacesProvisioningFacade,
    private readonly workspace: WorkspaceFacade,
    private readonly owner: InitialOwnerFacade,
    private readonly access: ProvisioningAccessFacade,
  ) {
    super();
  }

  async createIntent(
    admission: unknown,
    deploymentId: string,
    input: ProvisionWorkspaceInput,
  ): Promise<object> {
    const command = Object.freeze({ ...input });
    const preparedOwner = await this.owner.prepare({
      email: command.ownerEmail,
      name: command.ownerName,
      password: command.password,
    });
    const intent = Object.freeze({});
    this.intents.set(intent, { admission, deploymentId, input: command, owner: preparedOwner });
    return intent;
  }
  release(intent: object): void {
    this.intents.delete(intent);
  }
  resolve(intent: unknown): ProvisioningInvocation {
    const request = this.require(intent);
    return {
      admission: request.admission,
      deploymentId: request.deploymentId,
      intentKey: request.input.intentKey,
    };
  }
  async reserve(scope: PlatformControlScope, intent: unknown): Promise<void> {
    await this.ledger.reserve(scope, this.require(intent).input);
  }
  async prepare(scope: PlatformControlScope, intent: unknown): Promise<ProvisioningTenant | null> {
    const request = this.require(intent);
    const result = await this.ledger.prepare(scope, request.input);
    if (result.state === 'completed') {
      request.result = result;
      return null;
    }
    return { operationId: result.operationId, tenantId: result.tenantId, ownerId: result.ownerId };
  }
  async apply(
    control: PlatformControlScope,
    tenant: TransactionScope,
    intent: unknown,
  ): Promise<void> {
    const request = this.require(intent);
    await this.workspace.prepareInactive(tenant, { displayName: request.input.workspaceName });
    const ownerReceipt = await this.owner.create(tenant, request.owner);
    const accessReceipt = await this.access.initialize(tenant);
    const workspace = await this.workspace.activateProvisioning(tenant, {
      ownerReceipt,
      accessReceipt,
    });
    if (workspace.state !== 'active') throw new DatabaseUnavailableError();
    request.result = await this.ledger.complete(control, request.input);
  }
  completed(intent: object): MessageBoxProvisionWorkspaceResponse {
    const result = this.require(intent).result;
    if (result?.state !== 'completed') throw new DatabaseUnavailableError();
    return MessageBoxProvisionWorkspaceResponse.parse({
      operationId: result.operationId,
      tenantId: result.tenantId,
      ownerId: result.ownerId,
      state: 'active',
    });
  }
  private require(intent: unknown): Intent {
    const request =
      typeof intent === 'object' && intent !== null ? this.intents.get(intent) : undefined;
    if (!request) throw new DatabaseUnavailableError();
    return request;
  }
}

@Injectable()
export class ProvisionWorkspaceRegistration implements OnModuleInit {
  constructor(
    private readonly workflow: ProvisionWorkspaceWorkflow,
    private readonly registration: PlatformProvisioningRegistration,
  ) {}
  onModuleInit(): void {
    this.registration.registerWorkflow(this.workflow);
  }
}

@Injectable()
export class ProvisionWorkspaceUseCase {
  constructor(
    private readonly workflow: ProvisionWorkspaceWorkflow,
    private readonly executor: PlatformProvisioningPort,
    private readonly authentication: PlatformAuthenticationFacade,
    private readonly config: AppConfig,
  ) {}
  async execute(
    headers: PlatformAuthHeaders,
    input: unknown,
    signal?: AbortSignal,
  ): Promise<MessageBoxProvisionWorkspaceResponse> {
    const parsed = MessageBoxProvisionWorkspaceRequest.safeParse(input);
    if (!parsed.success) throw new InvalidProvisioningCommand();
    const deploymentId = this.config.provisioningDeploymentId;
    if (
      !deploymentId ||
      !this.config.provisioningFingerprintKeys ||
      !this.config.provisioningFingerprintActiveKeyId
    )
      throw new DatabaseUnavailableError();
    const admission = await this.authentication.verifyRequest(headers, signal);
    const intent = await this.workflow.createIntent(admission, deploymentId, parsed.data);
    try {
      await this.executor.reserve(intent, signal);
      await this.executor.apply(intent, signal);
      return this.workflow.completed(intent);
    } finally {
      this.workflow.release(intent);
    }
  }
}
