import { describe, expect, it } from 'vitest';
import { WorkspaceLifecycle } from './workspace-lifecycle.entity.js';
import {
  WorkspaceUnavailableError,
  WorkspaceVersionConflictError,
  WorkspaceLifecycleInvalidError,
} from './workspace-lifecycle.errors.js';

const input = {
  id: '00000000-0000-4000-8000-000000000001',
  provisioningOperationId: '00000000-0000-4000-8000-000000000002',
  displayName: '  Acme Кабинет  ',
  now: '2026-11-09T12:00:00.000Z',
};
const later = '2026-11-09T12:01:00.000Z';

describe('workspace lifecycle transitions', () => {
  it('denies active use and ordinary resume of incomplete provisioning', () => {
    const workspace = WorkspaceLifecycle.prepare(input);

    expect(() => {
      workspace.requireActive();
    }).toThrow(WorkspaceUnavailableError);
    expect(() =>
      workspace.changeState({ targetState: 'active', expectedLifecycleRevision: 1, now: later }),
    ).toThrow(WorkspaceUnavailableError);
  });

  it('activates prepared identity without changing namespace or operation identity', () => {
    const prepared = WorkspaceLifecycle.prepare(input);

    const active = prepared.activateProvisioning(later);

    expect(active.snapshot()).toEqual({
      id: input.id,
      provisioningOperationId: input.provisioningOperationId,
      displayName: input.displayName,
      state: 'active',
      lifecycleRevision: 2,
      createdAt: input.now,
      updatedAt: later,
    });
    expect(() => {
      active.requireActive();
    }).not.toThrow();
    expect(prepared.snapshot().state).toBe('provisioning');
  });

  it('suspends and resumes while preserving immutable identity', () => {
    const active = WorkspaceLifecycle.prepare(input).activateProvisioning(input.now);

    const suspended = active.changeState({
      targetState: 'suspended',
      expectedLifecycleRevision: 2,
      now: later,
    });
    const resumed = suspended.changeState({
      targetState: 'active',
      expectedLifecycleRevision: 3,
      now: later,
    });

    expect(() => {
      suspended.requireActive();
    }).toThrow(WorkspaceUnavailableError);
    expect(resumed.snapshot()).toMatchObject({
      id: input.id,
      provisioningOperationId: input.provisioningOperationId,
      state: 'active',
      lifecycleRevision: 4,
    });
  });

  it('rejects stale retries before considering an already matching state', () => {
    const active = WorkspaceLifecycle.prepare(input).activateProvisioning(input.now);
    const suspended = active.changeState({
      targetState: 'suspended',
      expectedLifecycleRevision: 2,
      now: later,
    });

    expect(() =>
      suspended.changeState({ targetState: 'suspended', expectedLifecycleRevision: 2, now: later }),
    ).toThrow(WorkspaceVersionConflictError);
  });

  it('returns the original unchanged entity for matching revision and state', () => {
    const active = WorkspaceLifecycle.prepare(input).activateProvisioning(input.now);

    expect(
      active.changeState({ targetState: 'active', expectedLifecycleRevision: 2, now: later }),
    ).toBe(active);
    expect(active.snapshot().updatedAt).toBe(input.now);
  });

  it('rejects revision overflow instead of losing CAS precision', () => {
    const workspace = WorkspaceLifecycle.restore({
      ...WorkspaceLifecycle.prepare(input).snapshot(),
      state: 'active',
      lifecycleRevision: Number.MAX_SAFE_INTEGER,
    });

    expect(() =>
      workspace.changeState({
        targetState: 'suspended',
        expectedLifecycleRevision: Number.MAX_SAFE_INTEGER,
        now: later,
      }),
    ).toThrow(WorkspaceVersionConflictError);
  });

  it('rejects malformed identity and nonfinite persisted revisions', () => {
    expect(() => WorkspaceLifecycle.prepare({ ...input, id: 'external-path' })).toThrow(
      WorkspaceLifecycleInvalidError,
    );
    expect(() =>
      WorkspaceLifecycle.restore({
        ...WorkspaceLifecycle.prepare(input).snapshot(),
        lifecycleRevision: NaN,
      }),
    ).toThrow(WorkspaceLifecycleInvalidError);
  });

  it('does not accept another operation as the same provisioning identity', () => {
    const workspace = WorkspaceLifecycle.prepare(input);

    expect(workspace.matchesProvisioning(input.id, input.provisioningOperationId)).toBe(true);
    expect(workspace.matchesProvisioning(input.id, input.id)).toBe(false);
  });
});

describe('workspace display name', () => {
  it('preserves the exact display name through lifecycle changes', () => {
    const workspace = WorkspaceLifecycle.prepare(input).activateProvisioning(input.now);
    expect(workspace.snapshot().displayName).toBe(input.displayName);
  });

  it('counts Unicode code points and accepts 200 supplementary characters', () => {
    const displayName = '😀'.repeat(200);
    expect(WorkspaceLifecycle.prepare({ ...input, displayName }).snapshot().displayName).toBe(
      displayName,
    );
  });

  it.each(['', '  ', '\t', 'x\n', 'x\u007f', 'x\u0085', 'a'.repeat(201)])(
    'rejects an invalid display name %j',
    (displayName) => {
      expect(() => WorkspaceLifecycle.prepare({ ...input, displayName })).toThrow(
        WorkspaceLifecycleInvalidError,
      );
    },
  );

  it('restores an existing unnamed workspace without inventing a name', () => {
    const legacy = WorkspaceLifecycle.restore({
      ...WorkspaceLifecycle.prepare(input).snapshot(),
      displayName: null,
      state: 'active',
    });
    expect(legacy.snapshot().displayName).toBeNull();
  });
});

it('rejects malformed Unicode names before creating an identity', () => {
  expect(() => WorkspaceLifecycle.prepare({ ...input, displayName: '\ud800' })).toThrow(
    WorkspaceLifecycleInvalidError,
  );
});
