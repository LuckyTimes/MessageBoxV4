import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { z } from 'zod';
import { MessageBoxUserGroupPolicyResponse } from '@app/contracts';
import type { DeliveryCase } from './delivery-native-case.js';
export type DeliveryMutationKind = 'transfer' | 'revoke' | 'send-policy' | 'account';
export interface DeliveryMutation {
  readonly operation: 'transfer' | 'policy' | 'account';
  run(): Promise<void>;
  restore(): Promise<void>;
}
async function policyMutation(
  c: DeliveryCase,
  kind: 'revoke' | 'send-policy',
): Promise<DeliveryMutation> {
  const admin = c.f.principals.admin;
  const response = await c.f.client.get(admin, 'memberships/' + c.actor.actorId + '/group-policy');
  expect(response.status).toBe(200);
  const current = MessageBoxUserGroupPolicyResponse.parse(await response.json());
  const suffix = kind === 'revoke' ? 'groups' : 'send-policy';
  const value =
    kind === 'revoke' ? { groupIds: [] } : { policy: { mode: 'selected', accountIds: [] } };
  return {
    operation: 'policy',
    run: async () => {
      const changed = await fetch(
        c.f.client.base + '/api/v1/memberships/' + c.actor.actorId + '/' + suffix,
        {
          method: 'PUT',
          headers: c.f.client.headers(admin),
          signal: AbortSignal.timeout(12000),
          body: JSON.stringify({
            ...value,
            expectedIdentityConfigVersion: current.identityConfigVersion,
            expectedAccessConfigVersion: current.accessConfigVersion,
          }),
        },
      );
      expect(changed.status).toBe(200);
    },
    restore: async () => {
      const restored = await c.f.policy(
        admin,
        c.actor.actorId,
        suffix,
        kind === 'revoke' ? { groupIds: current.groupIds } : { policy: current.policy },
      );
      expect(restored.status).toBe(200);
    },
  };
}
function accountMutation(c: DeliveryCase): DeliveryMutation {
  const admin = c.f.principals.admin;
  const command = {
    type: 'account-enabled',
    tenantId: admin.tenantId,
    actorId: admin.actorId,
    accountId: c.command.account_id,
    cookie: admin.cookie,
    csrf: admin.csrf,
  } satisfies {
    type: 'account-enabled';
    tenantId: string;
    actorId: string;
    accountId: string;
    cookie: string;
    csrf: string;
  };
  return {
    operation: 'account',
    run: async () => {
      await c.f.client.control({ ...command, enabled: false });
      expect(c.f.client.events.filter((e) => e.type === 'account-state').at(-1)).toMatchObject({
        changed: true,
        enabled: false,
        nativeConnected: null,
      });
    },
    restore: async () => {
      await c.f.client.control({ ...command, enabled: true });
      await c.f.state.setting({
        kind: 'account-connected',
        tenantId: admin.tenantId,
        id: c.command.account_id,
        value: true,
      });
    },
  };
}
export async function deliveryMutation(
  c: DeliveryCase,
  kind: DeliveryMutationKind,
): Promise<DeliveryMutation> {
  if (kind === 'account') return accountMutation(c);
  if (kind === 'revoke' || kind === 'send-policy') return policyMutation(c, kind);
  expect((await c.f.groups(c.f.principals.admin, c.actor.actorId, c.actor.groupIds)).status).toBe(
    200,
  );
  return {
    operation: 'transfer',
    run: async () => {
      const command = c.command;
      const response = await c.f.client.post(
        c.actor,
        'subjects/' + command.subject_id + '/transfers',
        {
          idempotency_key: randomUUID(),
          expected_version: command.expected_version,
          expected_assignment_version: command.expected_assignment_version,
          dialog_generation: command.dialog_generation,
          target_group_id: z.uuid().parse(c.actor.groupIds[1]),
        },
      );
      expect(response.status).toBe(200);
    },
    restore: () => Promise.resolve(),
  };
}
