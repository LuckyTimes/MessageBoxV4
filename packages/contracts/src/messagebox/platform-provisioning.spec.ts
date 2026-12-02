import { describe, expect, it } from 'vitest';
import {
  MessageBoxProvisionWorkspaceRequest,
  MessageBoxProvisionWorkspaceResponse,
} from './platform-provisioning.js';

const request = {
  intentKey: ' intent-1 ',
  workspaceName: ' Кабинет 😀 ',
  ownerEmail: 'owner@example.test',
  ownerName: ' Owner ',
  password: ' exact password ',
};
const response = {
  operationId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  ownerId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  state: 'active',
};
describe('platform workspace provisioning wire boundary', () => {
  it('preserves every request string exactly for the owning validators and fingerprint', () => {
    expect(MessageBoxProvisionWorkspaceRequest.parse(request)).toEqual(request);
  });
  it('rejects client supplied tenant and role authority', () => {
    expect(
      MessageBoxProvisionWorkspaceRequest.safeParse({ ...request, tenantId: response.tenantId })
        .success,
    ).toBe(false);
    expect(
      MessageBoxProvisionWorkspaceRequest.safeParse({ ...request, role: 'platform_admin' }).success,
    ).toBe(false);
  });
  it('rejects missing empty oversized or malformed intent keys', () => {
    expect(
      MessageBoxProvisionWorkspaceRequest.safeParse({ ...request, intentKey: undefined }).success,
    ).toBe(false);
    expect(
      MessageBoxProvisionWorkspaceRequest.safeParse({ ...request, intentKey: '' }).success,
    ).toBe(false);
    expect(
      MessageBoxProvisionWorkspaceRequest.safeParse({ ...request, intentKey: 'a'.repeat(129) })
        .success,
    ).toBe(false);
    expect(
      MessageBoxProvisionWorkspaceRequest.safeParse({ ...request, intentKey: '\uD800' }).success,
    ).toBe(false);
  });
  it('uses codepoint display name limits without trimming', () => {
    expect(
      MessageBoxProvisionWorkspaceRequest.parse({ ...request, workspaceName: '😀'.repeat(200) })
        .workspaceName,
    ).toBe('😀'.repeat(200));
    expect(
      MessageBoxProvisionWorkspaceRequest.safeParse({ ...request, workspaceName: '😀'.repeat(201) })
        .success,
    ).toBe(false);
    expect(
      MessageBoxProvisionWorkspaceRequest.safeParse({ ...request, workspaceName: ' \t ' }).success,
    ).toBe(false);
    expect(
      MessageBoxProvisionWorkspaceRequest.safeParse({ ...request, workspaceName: 'name\n' })
        .success,
    ).toBe(false);
  });
  it('does not replace owning email and password semantics with wire normalization', () => {
    const input = {
      ...request,
      ownerEmail: '"quoted name"@example.test',
      password: ' exact secret ',
    };
    expect(MessageBoxProvisionWorkspaceRequest.parse(input)).toEqual(input);
  });
  it('returns only stable IDs and known active state', () => {
    expect(MessageBoxProvisionWorkspaceResponse.parse(response)).toEqual(response);
    expect(
      MessageBoxProvisionWorkspaceResponse.safeParse({ ...response, state: 'reserved' }).success,
    ).toBe(false);
    expect(
      MessageBoxProvisionWorkspaceResponse.safeParse({ ...response, state: 'unknown' }).success,
    ).toBe(false);
  });
  it('rejects password secret and credential fields in the response', () => {
    expect(
      MessageBoxProvisionWorkspaceResponse.safeParse({ ...response, password: 'secret' }).success,
    ).toBe(false);
    expect(
      MessageBoxProvisionWorkspaceResponse.safeParse({ ...response, bootstrapSecret: 'secret' })
        .success,
    ).toBe(false);
    expect(
      MessageBoxProvisionWorkspaceResponse.safeParse({ ...response, credential: 'secret' }).success,
    ).toBe(false);
  });
});
