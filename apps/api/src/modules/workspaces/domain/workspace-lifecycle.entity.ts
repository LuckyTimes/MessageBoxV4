import {
  WorkspaceLifecycleInvalidError,
  WorkspaceUnavailableError,
  WorkspaceVersionConflictError,
} from './workspace-lifecycle.errors.js';

export type WorkspaceState = 'provisioning' | 'active' | 'suspended';
export type WorkspaceLifecycleSnapshot = Readonly<{
  id: string;
  provisioningOperationId: string;
  displayName: string | null;
  state: WorkspaceState;
  lifecycleRevision: number;
  createdAt: string;
  updatedAt: string;
}>;

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateDisplayName(value: string): void {
  if (
    !value.isWellFormed() ||
    Array.from(value).length < 1 ||
    Array.from(value).length > 200 ||
    value.trim().length === 0 ||
    /\p{Cc}/u.test(value)
  ) {
    throw new WorkspaceLifecycleInvalidError();
  }
}

function validateSnapshot(value: WorkspaceLifecycleSnapshot): void {
  if (value.displayName !== null) validateDisplayName(value.displayName);
  if (!['provisioning', 'active', 'suspended'].includes(value.state)) {
    throw new WorkspaceLifecycleInvalidError();
  }
  if (!uuidPattern.test(value.id) || !uuidPattern.test(value.provisioningOperationId)) {
    throw new WorkspaceLifecycleInvalidError();
  }
  if (!Number.isSafeInteger(value.lifecycleRevision) || value.lifecycleRevision < 1) {
    throw new WorkspaceLifecycleInvalidError();
  }
  if (
    !Number.isFinite(Date.parse(value.createdAt)) ||
    !Number.isFinite(Date.parse(value.updatedAt))
  ) {
    throw new WorkspaceLifecycleInvalidError();
  }
}

export class WorkspaceLifecycle {
  private constructor(private readonly value: WorkspaceLifecycleSnapshot) {}

  static prepare(
    input: Readonly<{
      id: string;
      provisioningOperationId: string;
      displayName: string;
      now: string;
    }>,
  ): WorkspaceLifecycle {
    validateDisplayName(input.displayName);
    return WorkspaceLifecycle.restore({
      displayName: input.displayName,
      id: input.id,
      provisioningOperationId: input.provisioningOperationId,
      state: 'provisioning',
      lifecycleRevision: 1,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  static restore(value: WorkspaceLifecycleSnapshot): WorkspaceLifecycle {
    validateSnapshot(value);
    return new WorkspaceLifecycle(Object.freeze({ ...value }));
  }

  snapshot(): WorkspaceLifecycleSnapshot {
    return this.value;
  }

  requireActive(): void {
    if (this.value.state !== 'active') throw new WorkspaceUnavailableError();
  }

  matchesProvisioning(id: string, operationId: string): boolean {
    return this.value.id === id && this.value.provisioningOperationId === operationId;
  }

  activateProvisioning(now: string): WorkspaceLifecycle {
    if (this.value.state !== 'provisioning') throw new WorkspaceUnavailableError();
    return this.transition('active', now);
  }

  changeState(
    input: Readonly<{
      targetState: 'active' | 'suspended';
      expectedLifecycleRevision: number;
      now: string;
    }>,
  ): WorkspaceLifecycle {
    if (this.value.state === 'provisioning') throw new WorkspaceUnavailableError();
    if (input.expectedLifecycleRevision !== this.value.lifecycleRevision) {
      throw new WorkspaceVersionConflictError();
    }
    if (this.value.state === input.targetState) return this;
    return this.transition(input.targetState, input.now);
  }

  private transition(state: WorkspaceState, now: string): WorkspaceLifecycle {
    if (this.value.lifecycleRevision === Number.MAX_SAFE_INTEGER) {
      throw new WorkspaceVersionConflictError();
    }
    return WorkspaceLifecycle.restore({
      ...this.value,
      state,
      lifecycleRevision: this.value.lifecycleRevision + 1,
      updatedAt: now,
    });
  }
}
