import { randomBytes, randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { AccessFixture } from './access.js';
import { UserPolicyState } from './user-group-policy-state.js';
import type { PolicyScenario } from './user-group-policy.js';
import { HistorySeed, type HistorySubject } from './history-seed.js';
import type { ProviderReceiptKey } from '../../src/platform/config/env.schema.js';
export class ProviderReceiptSeed {
  readonly policy: UserPolicyState;
  readonly history: HistorySeed;
  readonly tenants: string[] = [];
  owner: PolicyScenario | undefined;
  keys: ProviderReceiptKey[] = [];
  constructor(readonly access: AccessFixture) {
    this.policy = new UserPolicyState(access);
    this.history = new HistorySeed(access.database.admin);
  }
  async prepare(): Promise<void> {
    const initial = await this.access.seed({
      role: 'manager',
      actorOwner: false,
      targetOwner: false,
    });
    this.tenants.push(initial.tenantId);
    const seeded = await this.policy.seed(initial, {
      actorRole: 'manager',
      targetRole: 'tenant_admin',
      accounts: 2,
    });
    this.owner = { ...seeded, csrf: '' };
    this.keys = seeded.accountIds.map((accountId) => ({
      keyId: randomUUID(),
      secret: randomBytes(32).toString('base64url'),
      tenantId: seeded.tenantId,
      accountId,
      provider: 'telegram',
      connectorId: 'fixture-connector',
      companyId: 'fixture-company',
      nativeAccountId: randomUUID(),
      profile: 'fixture-private-user',
      credentialRef: randomUUID(),
    }));
    for (const key of this.keys) await this.restore(key);
  }
  foreign: PolicyScenario | undefined;
  async prepareForeign(): Promise<void> {
    const initial = await this.access.seed({
      role: 'manager',
      actorOwner: false,
      targetOwner: false,
    });
    this.tenants.push(initial.tenantId);
    const seeded = await this.policy.seed(initial, {
      actorRole: 'manager',
      targetRole: 'tenant_admin',
      accounts: 1,
    });
    this.foreign = { ...seeded, csrf: '' };
    const accountId = seeded.accountIds[0];
    if (!accountId) throw Error('Foreign own account missing');
    const key: ProviderReceiptKey = {
      keyId: randomUUID(),
      secret: randomBytes(32).toString('base64url'),
      tenantId: seeded.tenantId,
      accountId,
      provider: 'telegram',
      connectorId: 'fixture-connector',
      companyId: 'fixture-company',
      nativeAccountId: randomUUID(),
      profile: 'fixture-private-user',
      credentialRef: randomUUID(),
    };
    this.keys.push(key);
    await this.restore(key);
  }
  async route(s: PolicyScenario, peer: string): Promise<HistorySubject> {
    const subject = await this.history.subject(s);
    const route = this.history.route(subject);
    await this.access.database.admin.query(
      'UPDATE messaging.conversations SET identity=$3::jsonb WHERE tenant_id=$1 AND id=$2',
      [
        s.tenantId,
        route.id,
        JSON.stringify({
          messenger: 'telegram',
          external_peer_id: peer,
          username: null,
          phone: null,
        }),
      ],
    );
    return subject;
  }
  async restore(key: ProviderReceiptKey): Promise<void> {
    const { connectorId, companyId, nativeAccountId, profile, credentialRef } = key;
    const changed = await this.access.database.admin.query(
      "UPDATE connections.accounts SET enabled=true,archived=false,account_generation=0,provider='telegram',native_binding=$3::jsonb,accept_messages_after='2026-11-09T00:00:00Z' WHERE tenant_id=$1 AND id=$2",
      [
        key.tenantId,
        key.accountId,
        JSON.stringify({ connectorId, companyId, nativeAccountId, profile, credentialRef }),
      ],
    );
    expect(changed.rowCount).toBe(1);
  }
  async account(
    key: ProviderReceiptKey,
    change: 'disabled' | 'archived' | 'generation' | 'binding' | 'credential',
  ): Promise<void> {
    const statements = {
      disabled: 'enabled=false',
      archived: 'enabled=false,archived=true',
      generation: 'account_generation=1',
      binding:
        "native_binding=jsonb_set(native_binding,'{nativeAccountId}',to_jsonb('different-native'::text))",
      credential:
        "native_binding=jsonb_set(native_binding,'{credentialRef}',to_jsonb('different-reference'::text))",
    };
    const result = await this.access.database.admin.query(
      'UPDATE connections.accounts SET ' + statements[change] + ' WHERE tenant_id=$1 AND id=$2',
      [key.tenantId, key.accountId],
    );
    expect(result.rowCount).toBe(1);
  }
  async binding(
    key: ProviderReceiptKey,
    field: 'connectorId' | 'companyId' | 'nativeAccountId' | 'profile',
  ): Promise<void> {
    const result = await this.access.database.admin.query(
      "UPDATE connections.accounts SET native_binding=jsonb_set(native_binding,$3::text[],to_jsonb('mismatched'::text)) WHERE tenant_id=$1 AND id=$2",
      [key.tenantId, key.accountId, [field]],
    );
    expect(result.rowCount).toBe(1);
  }
  async workspace(key: ProviderReceiptKey, active: boolean): Promise<void> {
    const result = await this.access.database.admin.query(
      'UPDATE workspaces.workspaces SET state=$2 WHERE id=$1',
      [key.tenantId, active ? 'active' : 'suspended'],
    );
    expect(result.rowCount).toBe(1);
  }
}
