import { randomUUID } from 'node:crypto';
import { sql, type SQL } from 'drizzle-orm';
import { IdentityTerminalMutationWorkflow } from '../../src/platform/database/identity-terminal-mutation.js';
import {
  PinnedIdentityTerminalMutation,
  PostgresIdentityTerminalMutation,
} from '../../src/platform/database/identity-terminal-mutation.adapter.js';
import { ScopeRegistry, TenantDatabase } from '../../src/platform/database/transaction.js';
import { DatabaseUnavailableError } from '../../src/platform/database/transaction-runner.js';
import type {
  TransactionScope,
  TrustedTenantBinding,
} from '../../src/platform/database/transaction-scope.js';
import { parseLocalCredential } from '../../src/modules/identity/infrastructure/local-auth-adapter.js';
import {
  openLocalAuthFixture,
  type LocalAuthFixture,
  type LocalAuthScenario,
} from './local-auth.js';

export class TerminalWorkflow extends IdentityTerminalMutationWorkflow {
  readonly intent = Object.freeze({});
  binding: TrustedTenantBinding;
  digest: string;
  scope: TransactionScope | undefined;
  validations = 0;
  executions = 0;
  finishes = 0;
  live = true;
  cleanupThrows = false;
  readonly backendPids: number[] = [];
  check: (scope: TransactionScope) => Promise<void> = () => Promise.resolve();
  action: (scope: TransactionScope) => Promise<void>;
  constructor(
    readonly scenario: LocalAuthScenario,
    readonly database: TenantDatabase,
    readonly scopes: ScopeRegistry,
  ) {
    super();
    this.binding = { tenantId: scenario.tenantId, actorId: scenario.actorId };
    this.digest = parseLocalCredential(scenario.cookie).credentialHash;
    this.action = (scope) => this.revoke(scope);
  }
  resolve(intent: unknown): TrustedTenantBinding {
    if (intent !== this.intent || !this.live) throw new DatabaseUnavailableError();
    return this.binding;
  }
  sessionDigest(intent: unknown): string {
    this.resolve(intent);
    return this.digest;
  }
  async revalidate(scope: TransactionScope, intent: unknown): Promise<void> {
    this.resolve(intent);
    this.scope = scope;
    this.validations += 1;
    const pid = await this.statement(scope, sql`SELECT pg_backend_pid() AS pid`);
    const value = pid.rows[0]?.['pid'];
    if (typeof value !== 'number') throw new Error('Missing backend');
    this.backendPids.push(value);
    await this.check(scope);
    this.resolve(intent);
    this.scopes.entry(scope);
  }
  async execute(scope: TransactionScope, intent: unknown): Promise<void> {
    this.resolve(intent);
    this.executions += 1;
    await this.action(scope);
    this.resolve(intent);
    this.scopes.entry(scope);
  }
  finish(intent: unknown): void {
    this.finishes += 1;
    if (intent !== this.intent) return;
    this.live = false;
    if (this.cleanupThrows) throw new Error('SYNTHETIC_PRIVATE_CLEANUP');
  }
  async statement(
    scope: TransactionScope,
    query: SQL,
  ): Promise<Readonly<{ rows: Record<string, unknown>[] }>> {
    return await this.database.resolve(scope, this.binding).execute(query);
  }

  async revoke(scope: TransactionScope): Promise<void> {
    await this.statement(
      scope,
      sql`UPDATE identity.memberships SET config_version=config_version+1 WHERE id=${this.scenario.membershipId}`,
    );
    await this.statement(
      scope,
      sql`UPDATE identity.local_auth_sessions SET revoked_at=now(),row_version=row_version+1 WHERE id=${this.scenario.sessionId}`,
    );
  }
}
type TerminalCase = Readonly<{
  scenario: LocalAuthScenario;
  scopes: ScopeRegistry;
  database: TenantDatabase;
  workflow: TerminalWorkflow;
  registry: PinnedIdentityTerminalMutation;
  executor: PostgresIdentityTerminalMutation;
}>;
export async function terminalCase(fixture: LocalAuthFixture): Promise<TerminalCase> {
  const scenario = await fixture.seed();
  const scopes = new ScopeRegistry();
  const database = new TenantDatabase(scopes);
  const workflow = new TerminalWorkflow(scenario, database, scopes);
  const registry = new PinnedIdentityTerminalMutation();
  registry.registerIdentityTerminalMutation(workflow);
  const executor = new PostgresIdentityTerminalMutation(fixture.database.pool, scopes, registry);
  return { scenario, scopes, database, workflow, registry, executor };
}
export async function terminalState(
  fixture: LocalAuthFixture,
  scenario: LocalAuthScenario,
): Promise<Readonly<{ revoked: boolean; version: string; config: string }> | undefined> {
  const result = await fixture.database.admin.query<{
    revoked: boolean;
    version: string;
    config: string;
  }>(
    'SELECT s.revoked_at IS NOT NULL AS revoked,s.row_version::text AS version,m.config_version::text AS config FROM identity.local_auth_sessions s JOIN identity.memberships m ON m.id=s.membership_id WHERE s.id=$1',
    [scenario.sessionId],
  );
  return result.rows[0];
}
export async function siblingSession(
  fixture: LocalAuthFixture,
  scenario: LocalAuthScenario,
): Promise<string> {
  const id = randomUUID();
  await fixture.database.admin.query(
    'INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,credential_revision,auth_revision,membership_revision,row_version,expires_at) SELECT $1,tenant_id,user_id,membership_id,$2,csrf_hash,credential_revision,auth_revision,membership_revision,1,expires_at FROM identity.local_auth_sessions WHERE id=$3',
    [id, Buffer.alloc(32, 8), scenario.sessionId],
  );
  return id;
}
export { openLocalAuthFixture };
