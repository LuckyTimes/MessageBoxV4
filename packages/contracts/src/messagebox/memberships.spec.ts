import { describe, expect, it } from 'vitest';
import {
  MessageBoxCreateMembershipRequest,
  MessageBoxUpdateMembershipRequest,
  MessageBoxMembershipResponse,
} from './memberships.js';

const createInput = {
  email: '"synthetic"@example.test',
  name: '',
  role: 'manager',
  password: 'synthetic-password',
  groupIds: [],
};
describe('Membership wire boundary', () => {
  it('retains raw creation email and name for owning validation', () => {
    expect(MessageBoxCreateMembershipRequest.parse(createInput)).toMatchObject({
      email: createInput.email,
      name: '',
      policy: { mode: 'inherit' },
    });
  });
  it('requires explicit group selection on creation', () => {
    expect(
      MessageBoxCreateMembershipRequest.safeParse({
        email: 'a@example.test',
        name: 'A',
        role: 'manager',
        password: 'synthetic-password',
      }).success,
    ).toBe(false);
  });
  it('rejects tenant selection and platform role escalation', () => {
    expect(
      MessageBoxCreateMembershipRequest.safeParse({ ...createInput, tenantId: 'foreign' }).success,
    ).toBe(false);
    expect(
      MessageBoxCreateMembershipRequest.safeParse({ ...createInput, role: 'platform_admin' })
        .success,
    ).toBe(false);
  });
  it.each(['0', '-1', '01', '1.0', '9223372036854775808', '99999999999999999999'])(
    'rejects noncanonical or overflowing version %#',
    (version) => {
      expect(
        MessageBoxUpdateMembershipRequest.safeParse({ expectedConfigVersion: version }).success,
      ).toBe(false);
    },
  );
  it('accepts exact signed64 maximum without number coercion', () => {
    expect(
      MessageBoxUpdateMembershipRequest.parse({ expectedConfigVersion: '9223372036854775807' })
        .expectedConfigVersion,
    ).toBe('9223372036854775807');
    expect(MessageBoxUpdateMembershipRequest.safeParse({ expectedConfigVersion: 1 }).success).toBe(
      false,
    );
  });
  it('refuses email changes and group changes in membership-only update', () => {
    expect(
      MessageBoxUpdateMembershipRequest.safeParse({
        expectedConfigVersion: '1',
        email: 'other@example.test',
      }).success,
    ).toBe(false);
    expect(
      MessageBoxUpdateMembershipRequest.safeParse({ expectedConfigVersion: '1', groupIds: [] })
        .success,
    ).toBe(false);
    expect(
      MessageBoxUpdateMembershipRequest.safeParse({
        expectedConfigVersion: '1',
        policy: { mode: 'inherit' },
      }).success,
    ).toBe(false);
  });
  it('preserves selected empty as distinct from inherit', () => {
    expect(
      MessageBoxCreateMembershipRequest.parse({
        ...createInput,
        policy: { mode: 'selected', accountIds: [] },
      }).policy,
    ).toEqual({ mode: 'selected', accountIds: [] });
  });
  it('rejects secret fields in public response', () => {
    expect(
      MessageBoxMembershipResponse.safeParse({
        id: '11111111-1111-4111-8111-111111111111',
        email: 'a@example.test',
        name: 'A',
        role: 'manager',
        enabled: true,
        hasOwnerGrant: false,
        configVersion: '1',
        password: 'synthetic-password',
      }).success,
    ).toBe(false);
  });
});
