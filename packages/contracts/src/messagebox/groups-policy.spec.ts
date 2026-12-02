import { describe, expect, it } from 'vitest';
import {
  MessageBoxCreateGroupRequest,
  MessageBoxGroupResponse,
  MessageBoxRenameGroupRequest,
  MessageBoxReplaceUserGroupsRequest,
  MessageBoxSetUserSendPolicyRequest,
  MessageBoxUserSendPolicy,
} from '../index.js';

const account = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

describe('MessageBox group transport contracts', () => {
  it('accepts group creation without deriving authority from the request', () => {
    expect(MessageBoxCreateGroupRequest.parse({ name: 'Support' })).toEqual({ name: 'Support' });
  });
  it.each(['tenantId', 'role', 'actorId'])('rejects the extra authority field %s', (field) => {
    expect(
      MessageBoxCreateGroupRequest.safeParse({ name: 'Support', [field]: 'claimed' }).success,
    ).toBe(false);
  });
  it('preserves the supplied group name without undocumented trimming', () => {
    expect(
      MessageBoxRenameGroupRequest.parse({ name: '  Support  ', expectedVersion: 1 }).name,
    ).toBe('  Support  ');
  });
  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid config version %s',
    (expectedVersion) => {
      expect(
        MessageBoxRenameGroupRequest.safeParse({ name: 'Support', expectedVersion }).success,
      ).toBe(false);
    },
  );
  it('accepts an explicitly empty group assignment', () => {
    expect(
      MessageBoxReplaceUserGroupsRequest.parse({ groupIds: [], expectedVersion: 1 }).groupIds,
    ).toEqual([]);
  });
  it('canonicalizes UUIDs before checking uniqueness', () => {
    expect(
      MessageBoxReplaceUserGroupsRequest.parse({
        groupIds: [account.toUpperCase()],
        expectedVersion: 1,
      }).groupIds,
    ).toEqual([account]);
  });
  it('rejects UUID case aliases as duplicate group identifiers', () => {
    expect(
      MessageBoxReplaceUserGroupsRequest.safeParse({
        groupIds: [account, account.toUpperCase()],
        expectedVersion: 1,
      }).success,
    ).toBe(false);
  });
  it('keeps selected-empty distinct from inherit', () => {
    expect(MessageBoxUserSendPolicy.parse({ mode: 'selected', accountIds: [] })).toEqual({
      mode: 'selected',
      accountIds: [],
    });
    expect(MessageBoxUserSendPolicy.parse({ mode: 'inherit' })).toEqual({ mode: 'inherit' });
  });
  it('rejects account identifiers on inherit rather than silently discarding them', () => {
    expect(MessageBoxUserSendPolicy.safeParse({ mode: 'inherit', accountIds: [] }).success).toBe(
      false,
    );
  });
  it('rejects duplicated selected account identifiers', () => {
    expect(
      MessageBoxSetUserSendPolicyRequest.safeParse({
        expectedVersion: 1,
        policy: { mode: 'selected', accountIds: [account, account.toUpperCase()] },
      }).success,
    ).toBe(false);
  });
  it('rejects claimed permissions nested in a send policy', () => {
    expect(
      MessageBoxSetUserSendPolicyRequest.safeParse({
        expectedVersion: 1,
        policy: { mode: 'selected', accountIds: [], sendAllowed: true },
      }).success,
    ).toBe(false);
  });
  it('canonicalizes only UUID response identity fields', () => {
    expect(
      MessageBoxGroupResponse.parse({ id: account.toUpperCase(), name: 'AAbb', configVersion: 1 }),
    ).toEqual({
      id: account,
      name: 'AAbb',
      configVersion: 1,
    });
  });
});
