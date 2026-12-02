import { InitialAccountAccessWriter } from '../../src/modules/access/application/initial-account-access-writer.js';
import { CurrentMembershipCreation } from '../../src/modules/identity/application/membership-creation.js';
import { DrizzleMembershipCreationWriter } from '../../src/modules/identity/infrastructure/persistence/membership-creation.writer.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import { CurrentAccessInitializationFacade } from '../../src/modules/access/application/current-access-initialization.facade.js';
import { InitialUserAccessWriter } from '../../src/modules/access/application/initial-user-access-writer.js';
import { DrizzleGroupGrantsRepository } from '../../src/modules/access/infrastructure/persistence/drizzle-group-grants.repository.js';
import {
  CryptoAccessRecordIds,
  DrizzleGrantsStateRepository,
} from '../../src/modules/access/infrastructure/persistence/drizzle-grants.repository.js';
import { CreateMembershipUseCase } from '../../src/modules/administration/application/create-membership.use-case.js';
import { ManageMembershipUseCase } from '../../src/modules/administration/application/manage-membership.use-case.js';
import { MembershipCommands } from '../../src/modules/administration/application/membership-http.use-case.js';

import type { AccessFixture } from './access.js';
import { randomUUID } from 'node:crypto';
import { AccessContextResolver } from '../../src/modules/access/application/access-context.js';
import { deliveryLocalAuthentication } from './media-delivery-local-auth.js';
import { CurrentAccessFacade } from '../../src/modules/access/infrastructure/access-policy-adapter.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import {
  SelfMembershipWorkflow,
  type SelfMembershipCommand,
} from '../../src/modules/administration/application/self-membership-workflow.js';
import { SelfMembershipMutationUseCase } from '../../src/modules/administration/application/self-membership-mutation.use-case.js';
import {
  PinnedIdentityTerminalMutation,
  PostgresIdentityTerminalMutation,
} from '#platform/database/identity-terminal-mutation.adapter';
import {
  openMembershipTerminalFixture,
  type MembershipTerminalFixture,
} from './local-membership-terminal-session.js';
import type { LocalAuthScenario } from './local-auth.js';
import type { MembershipState } from '../../src/modules/identity/domain/memberships.js';

export interface SelfWorkflowFixture {
  readonly terminal: MembershipTerminalFixture;
  readonly audit: RecordEventUseCase;
  readonly workflow: SelfMembershipWorkflow;
  readonly executor: PostgresIdentityTerminalMutation;
  readonly useCase: SelfMembershipMutationUseCase;
  scenario(): Promise<LocalAuthScenario>;
  close(): Promise<void>;
}
function workflowServices(
  terminal: MembershipTerminalFixture,
): Omit<SelfWorkflowFixture, 'scenario' | 'close'> {
  const { core } = terminal;
  const contexts = new AccessContextResolver(
    core.runner,
    deliveryLocalAuthentication(core.authentication),
    core.identity,
    core.workspace,
  );
  const access = new CurrentAccessFacade(
    contexts,
    new DrizzleCurrentAccessFacts(core.runner, core.database),
  );
  const audit = new RecordEventUseCase(core.runner, new DrizzleAuditRepository(core.database));
  const workflow = new SelfMembershipWorkflow(core.facade, core.memberships, access, audit);
  const registration = new PinnedIdentityTerminalMutation();
  registration.registerIdentityTerminalMutation(workflow);
  const executor = new PostgresIdentityTerminalMutation(
    terminal.seed.database.pool,
    core.scopes,
    registration,
  );
  const useCase = new SelfMembershipMutationUseCase(workflow, executor);
  return { terminal, audit, workflow, executor, useCase };
}
export async function openSelfWorkflowFixture(): Promise<SelfWorkflowFixture> {
  const terminal = await openMembershipTerminalFixture();
  const services = workflowServices(terminal);
  const tenants: string[] = [];
  return {
    ...services,
    async scenario(): Promise<LocalAuthScenario> {
      const s = await terminal.scenario();
      tenants.push(s.tenantId);
      await terminal.seed.database.admin.query(
        'INSERT INTO access.authority_revisions(id,tenant_id,access_revision) VALUES($1,$2,1)',
        [randomUUID(), s.tenantId],
      );
      await terminal.seed.database.admin.query(
        "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'selected',1)",
        [randomUUID(), s.tenantId, s.actorId],
      );
      return s;
    },
    async close(): Promise<void> {
      await terminal.seed.database.admin.query(
        'DELETE FROM access.user_send_policies WHERE tenant_id=ANY($1::uuid[])',
        [tenants],
      );
      await terminal.seed.database.admin.query(
        'DELETE FROM access.authority_revisions WHERE tenant_id=ANY($1::uuid[])',
        [tenants],
      );
      await terminal.close();
    },
  };
}
export function selfCommand(
  s: LocalAuthScenario,
  patch: Readonly<{
    name?: string;
    enabled?: boolean;
    password?: string;
    expectedConfigVersion?: string;
  }> = {},
): SelfMembershipCommand {
  return {
    userId: s.actorId,
    correlationId: randomUUID(),
    input: { expectedConfigVersion: '1', ...patch },
  };
}
export async function workflowState(
  fixture: SelfWorkflowFixture,
  s: LocalAuthScenario,
): Promise<
  | Readonly<{
      config: string;
      credential: string;
      auth: string;
      enabled: boolean;
      revoked: boolean;
      intents: number;
      audit: number;
    }>
  | undefined
> {
  const result = await fixture.terminal.seed.database.admin.query<{
    config: string;
    credential: string;
    auth: string;
    enabled: boolean;
    revoked: boolean;
    intents: number;
    audit: number;
  }>(
    'SELECT m.config_version::text AS config,c.credential_revision::text AS credential,m.auth_revision::text AS auth,u.enabled,s.revoked_at IS NOT NULL AS revoked,(SELECT count(*)::int FROM identity.change_intents WHERE tenant_id=$1 AND user_id=$2) AS intents,(SELECT count(*)::int FROM audit.events WHERE tenant_id=$1 AND entity_id=$2) AS audit FROM identity.memberships m JOIN identity.users u ON u.tenant_id=m.tenant_id AND u.id=m.user_id JOIN identity.password_credentials c ON c.tenant_id=m.tenant_id AND c.user_id=m.user_id JOIN identity.local_auth_sessions s ON s.tenant_id=m.tenant_id AND s.id=$3 WHERE m.tenant_id=$1 AND m.user_id=$2',
    [s.tenantId, s.actorId, s.sessionId],
  );
  return result.rows[0];
}
export async function installWriteFault(
  fixture: Awaited<ReturnType<typeof openSelfWorkflowFixture>>,
  s: LocalAuthScenario,
  stage: 'credential' | 'intent' | 'audit' | 'revoke',
): Promise<() => Promise<void>> {
  const tables = {
    credential: 'identity.password_credentials',
    intent: 'identity.change_intents',
    audit: 'audit.events',
    revoke: 'identity.local_auth_sessions',
  } as const;
  const table = tables[stage];
  const id = 'mb4025_' + randomUUID().replaceAll('-', '');
  const schema = table.split('.')[0];
  if (!schema) throw new Error('Missing fault schema');
  const event = stage === 'intent' || stage === 'audit' ? 'INSERT' : 'UPDATE';
  const fault =
    stage === 'audit'
      ? "RAISE EXCEPTION USING MESSAGE='synthetic025fault', ERRCODE='22012';"
      : "RAISE EXCEPTION 'synthetic025fault';";
  const admin = fixture.terminal.seed.database.admin;
  await admin.query(
    'CREATE FUNCTION ' +
      schema +
      '.' +
      id +
      '() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.tenant_id::text=TG_ARGV[0] THEN ' +
      fault +
      ' END IF; RETURN NEW; END $$',
  );
  const statement = await admin.query<{ statement: string }>(
    "SELECT format('CREATE TRIGGER %I AFTER " +
      event +
      ' ON ' +
      table +
      ' FOR EACH ROW EXECUTE FUNCTION ' +
      schema +
      '.' +
      id +
      "(%L)', $1::text, $2::text) AS statement",
    [id, s.tenantId],
  );
  const ddl = statement.rows[0]?.statement;
  if (!ddl) throw new Error('Missing fault DDL');
  await admin.query(ddl);
  return async () => {
    await admin.query('DROP TRIGGER ' + id + ' ON ' + table);
    await admin.query('DROP FUNCTION ' + schema + '.' + id + '()');
  };
}
export async function currentMember(
  fixture: Awaited<ReturnType<typeof openSelfWorkflowFixture>>,
  s: LocalAuthScenario,
): Promise<MembershipState | null> {
  return fixture.terminal.run(s, 'shared', (scope) =>
    fixture.terminal.core.identity.findMembership(scope, { userId: s.actorId }),
  );
}

export function createMembershipCommands(fixture: AccessFixture): MembershipCommands {
  const { runner, database, identity, facade } = fixture.services;
  const ids = new CryptoAccessRecordIds();
  const creation = new CurrentMembershipCreation(
    runner,
    identity,
    new PasswordCodecAdapter(),
    new DrizzleMembershipCreationWriter(database),
  );
  const initialization = new CurrentAccessInitializationFacade(
    facade,
    creation,
    new InitialUserAccessWriter(
      new DrizzleGrantsStateRepository(runner, database, ids),
      new DrizzleGroupGrantsRepository(runner, database, ids),
      ids,
    ),
    new InitialAccountAccessWriter(
      facade,
      new DrizzleGrantsStateRepository(runner, database, ids),
      ids,
      runner,
    ),
  );
  return new MembershipCommands(
    new CreateMembershipUseCase(runner, facade, creation, initialization),
    new ManageMembershipUseCase(runner, facade, identity),
    new RecordEventUseCase(runner, new DrizzleAuditRepository(database)),
  );
}
