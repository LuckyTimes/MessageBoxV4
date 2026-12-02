import { describe, expect, it } from 'vitest';
import {
  MessageBoxWorkspaceDisplayName,
  MessageBoxWorkspaceLifecycleParams,
  MessageBoxChangeWorkspaceLifecycleRequest,
  MessageBoxWorkspaceLifecycleResponse,
} from './workspace-lifecycle.js';

describe('workspace lifecycle wire contract', () => {
  it('preserves exact name whitespace and case', () => {
    expect(MessageBoxWorkspaceDisplayName.parse('  Кабинет AcMe  ')).toBe('  Кабинет AcMe  ');
  });

  it('counts supplementary Unicode characters as single code points', () => {
    expect(MessageBoxWorkspaceDisplayName.safeParse('😀'.repeat(200)).success).toBe(true);
    expect(MessageBoxWorkspaceDisplayName.safeParse('😀'.repeat(201)).success).toBe(false);
  });

  it.each(['', '  ', '\t', 'Name\n', 'Name\u007f', 'Name\u0085'])(
    'rejects empty or control-containing name %j',
    (name) => {
      expect(MessageBoxWorkspaceDisplayName.safeParse(name).success).toBe(false);
    },
  );

  it('canonicalizes only UUID selectors and rejects authority fields', () => {
    const workspaceId = 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA';
    expect(MessageBoxWorkspaceLifecycleParams.parse({ workspaceId }).workspaceId).toBe(
      workspaceId.toLowerCase(),
    );
    expect(
      MessageBoxWorkspaceLifecycleParams.safeParse({ workspaceId, platformAdmin: true }).success,
    ).toBe(false);
  });

  it('requires a positive safe CAS revision and forbids provisioning from HTTP', () => {
    expect(
      MessageBoxChangeWorkspaceLifecycleRequest.safeParse({
        targetState: 'active',
        expectedLifecycleRevision: Number.MAX_SAFE_INTEGER,
      }).success,
    ).toBe(true);
    expect(
      MessageBoxChangeWorkspaceLifecycleRequest.safeParse({
        targetState: 'active',
        expectedLifecycleRevision: Number.MAX_SAFE_INTEGER + 1,
      }).success,
    ).toBe(false);
    expect(
      MessageBoxChangeWorkspaceLifecycleRequest.safeParse({
        targetState: 'suspended',
        expectedLifecycleRevision: 0,
      }).success,
    ).toBe(false);
    expect(
      MessageBoxChangeWorkspaceLifecycleRequest.safeParse({
        targetState: 'provisioning',
        expectedLifecycleRevision: 1,
      }).success,
    ).toBe(false);
  });

  it('permits existing unnamed rows without adding internal operation identifiers', () => {
    const response = {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      displayName: null,
      state: 'suspended',
      lifecycleRevision: 3,
      createdAt: '2026-11-09T12:00:00.000Z',
      updatedAt: '2026-11-09T12:01:00.000Z',
    };
    expect(MessageBoxWorkspaceLifecycleResponse.parse(response)).toEqual(response);
    expect(
      MessageBoxWorkspaceLifecycleResponse.safeParse({
        ...response,
        provisioningOperationId: response.id,
      }).success,
    ).toBe(false);
  });
});

it('rejects malformed Unicode before provisioning allocation', () => {
  expect(MessageBoxWorkspaceDisplayName.safeParse('\ud800').success).toBe(false);
});
