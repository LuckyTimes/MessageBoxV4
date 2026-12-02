import type { TransactionScope } from '../../src/platform/database/transaction-scope.js';
import { TerminalWorkflow } from './identity-terminal-mutation.js';
import {
  PinnedIdentityTerminalMutation,
  PostgresIdentityTerminalMutation,
} from '../../src/platform/database/identity-terminal-mutation.adapter.js';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { TenantAdmissionRegistry } from '../../src/platform/database/tenant-admission.js';
import { PostgresTransactionRunner } from '../../src/platform/database/transaction-runner.adapter.js';
import {
  PinnedCredentialLookupStatements,
  PostgresLocalCredentialLookup,
} from '../../src/platform/database/control-operation.adapter.js';
import { CurrentIdentityFacade } from '../../src/modules/identity/application/memberships.js';
import { CurrentMembershipSelfChange } from '../../src/modules/identity/application/current-membership-self-change.facade.js';
import { DrizzleMembershipRepositoryFactory } from '../../src/modules/identity/infrastructure/persistence/drizzle-memberships.repository.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import { PrivateCredentialCandidateLookup } from '../../src/modules/identity/infrastructure/persistence/credential-lookup.js';
import { terminalCase } from './identity-terminal-mutation.js';
import type { LocalAuthFixture, LocalAuthScenario } from './local-auth.js';

type ReceiptCase = Awaited<ReturnType<typeof terminalCase>> &
  Readonly<{
    runner: PostgresTransactionRunner;
    identity: CurrentIdentityFacade;
    self: CurrentMembershipSelfChange;
  }>;
type SelfState = Readonly<{
  name: string;
  enabled: boolean;
  role: string;
  config: string;
  credential: string;
  auth: string;
  membership: string;
  intents: number;
}>;

export async function receiptCase(fixture: LocalAuthFixture): Promise<ReceiptCase> {
  const c = await terminalCase(fixture);
  const runner = new PostgresTransactionRunner(
    fixture.database.pool,
    c.scopes,
    new TenantAdmissionRegistry(),
  );
  const codec = new PasswordCodecAdapter();
  const statements = new PinnedCredentialLookupStatements();
  const identity = new CurrentIdentityFacade(
    runner,
    new DrizzleMembershipRepositoryFactory(c.database, codec),
    codec,
    new PrivateCredentialCandidateLookup(
      new PostgresLocalCredentialLookup(fixture.database.pool, statements),
      statements,
    ),
  );
  const self = new CurrentMembershipSelfChange(runner, identity);
  return { ...c, runner, identity, self };
}

export function gate(): Readonly<{ ready: Promise<void>; release: () => void }> {
  let release: () => void = () => {
    throw new Error('Gate not initialized');
  };
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release };
}

export async function selfState(
  fixture: LocalAuthFixture,
  s: LocalAuthScenario,
): Promise<SelfState | undefined> {
  const result = await fixture.database.admin.query<{
    name: string;
    enabled: boolean;
    role: string;
    config: string;
    credential: string;
    auth: string;
    membership: string;
    intents: number;
  }>(
    'SELECT u.name,u.enabled,m.role,m.config_version::text AS config,c.credential_revision::text AS credential,m.auth_revision::text AS auth,m.membership_revision::text AS membership,(SELECT count(*)::int FROM identity.change_intents WHERE tenant_id=$1 AND user_id=$2) AS intents FROM identity.users u JOIN identity.memberships m ON m.tenant_id=u.tenant_id AND m.user_id=u.id JOIN identity.password_credentials c ON c.tenant_id=u.tenant_id AND c.user_id=u.id WHERE u.tenant_id=$1 AND u.id=$2',
    [s.tenantId, s.actorId],
  );
  return result.rows[0];
}

export async function changeOtherOwner(
  fixture: LocalAuthFixture,
  s: LocalAuthScenario,
): Promise<void> {
  await fixture.database.admin.query(
    'UPDATE identity.memberships SET has_owner_grant=false WHERE tenant_id=$1 AND user_id=$2',
    [s.tenantId, s.targetId],
  );
}

export async function mutatePinnedState(
  c: Awaited<ReturnType<typeof receiptCase>>,
  scope: Parameters<typeof c.self.apply>[0],
): Promise<void> {
  await c.database
    .resolve(scope, c.workflow.binding)
    .execute(sql`UPDATE identity.users SET name=${randomUUID()} WHERE id=${c.scenario.actorId}`);
}

export function nextReceiptInvocation(
  fixture: LocalAuthFixture,
  c: Awaited<ReturnType<typeof receiptCase>>,
  scenario: LocalAuthScenario = c.scenario,
): Readonly<{ workflow: TerminalWorkflow; executor: PostgresIdentityTerminalMutation }> {
  const workflow = new TerminalWorkflow(scenario, c.database, c.scopes);
  const registration = new PinnedIdentityTerminalMutation();
  registration.registerIdentityTerminalMutation(workflow);
  const executor = new PostgresIdentityTerminalMutation(
    fixture.database.pool,
    c.scopes,
    registration,
  );
  return { workflow, executor };
}

export function applyNameChange(
  c: Awaited<ReturnType<typeof receiptCase>>,
  scope: TransactionScope,
  name: string,
): ReturnType<CurrentMembershipSelfChange['apply']> {
  return c.self.apply(scope, {
    userId: c.scenario.actorId,
    expectedConfigVersion: 1n,
    patch: { name },
  });
}
