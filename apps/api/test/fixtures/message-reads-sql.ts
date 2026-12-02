import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll } from 'vitest';
import type { TransactionRequest } from '../../src/platform/database/transaction-runner.js';
import { openAccessFixture, type AccessFixture, type AccessScenario } from './access.js';
import { DrizzleMessageReadRepository } from '../../src/modules/messaging/infrastructure/message-reads-adapter.js';
import { PostgresHistoryAccounts } from '../../src/modules/connections/infrastructure/history-accounts.adapter.js';
import { readPins, readClosure } from './message-reads-closure.js';

interface ReadScenario extends AccessScenario {
  readonly subject: string;
  readonly conversation: string;
  readonly account: string;
  readonly group: string;
  readonly hiddenGroup: string;
}
interface MessageInput {
  readonly session?: string;
  readonly group?: string;
  readonly direction?: string;
  readonly source?: string;
  readonly at?: string;
}
export let fixture: AccessFixture;
let pins: Readonly<Record<string, string>>;
const tenants: string[] = [];
beforeAll(async () => {
  pins = await readPins();
  fixture = await openAccessFixture();
});
afterAll(async () => {
  for (const table of [
    'message_reads',
    'provider_read_watermarks',
    'messages',
    'responsibilities',
    'conversations',
    'subjects',
  ])
    await fixture.database.admin.query(
      'DELETE FROM messaging.' + table + ' WHERE tenant_id=ANY($1::uuid[])',
      [tenants],
    );
  await fixture.database.admin.query(
    'DELETE FROM connections.accounts WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.close();
  await readClosure(pins, { phase: 'SQL8', tenants, noApiChild: true });
});
export async function seed(): Promise<ReadScenario> {
  const base = await fixture.seed({ role: 'manager', actorOwner: false });
  tenants.push(base.tenantId);
  const value = {
    ...base,
    subject: randomUUID(),
    conversation: randomUUID(),
    account: randomUUID(),
    group: randomUUID(),
    hiddenGroup: randomUUID(),
  };
  await fixture.database.admin.query(
    "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation,accept_messages_after) VALUES($1,$2,'telegram','Read SQL fixture',true,false,0,0,'2024-01-01T00:00:00Z')",
    [value.account, value.tenantId],
  );
  await fixture.database.admin.query(
    "INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,'Visible'),($3,$2,'Hidden')",
    [value.group, value.tenantId, value.hiddenGroup],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), value.tenantId, value.actorId, value.group],
  );
  await fixture.database.admin.query(
    "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id) VALUES($1,$2,'conversation','Synthetic read',$3)",
    [value.subject, value.tenantId, value.group],
  );
  await fixture.database.admin.query(
    "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,'123','{}','direct')",
    [value.conversation, value.tenantId, value.subject, value.account],
  );
  return value;
}
export async function message(value: ReadScenario, input: MessageInput = {}): Promise<string> {
  const id = randomUUID();
  await fixture.database.admin.query(
    "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,session_id,history_group_id,direction,source,author,occurred_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'{}',$10)",
    [
      id,
      value.tenantId,
      value.subject,
      value.conversation,
      value.account,
      input.session ?? null,
      input.group ?? value.group,
      input.direction ?? 'inbound',
      input.source ?? 'live',
      input.at ?? '2026-01-01T00:00:01Z',
    ],
  );
  return id;
}
export async function session(
  value: ReadScenario,
  group = value.group,
  endedAt: string | null = null,
): Promise<string> {
  const id = randomUUID();
  await fixture.database.admin.query(
    "INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id,started_at,ended_at,close_reason) VALUES($1,$2,$3,$4,$5,'2026-01-01T00:00:00.500000Z',$6,$7)",
    [
      id,
      value.tenantId,
      value.subject,
      value.actorId,
      group,
      endedAt,
      endedAt === null ? null : 'closed',
    ],
  );
  return id;
}
export async function count(
  value: ReadScenario,
  subject = value.subject,
): Promise<number | undefined> {
  const services = fixture.services;
  const proof = await services.authentication.verifyCookie(value.cookie);
  return services.runner.run(
    {
      admission: proof,
      operationId: randomUUID(),
      locks: readLocks(value, subject),
    },
    async (scope) => {
      const context = await services.facade.resolveCurrentContext(scope, {
        kind: 'local_cookie',
        proof,
      });
      const opaque = await services.read.create(scope, context);
      const plan = await services.read.revalidate(scope, opaque);
      const facts = await new PostgresHistoryAccounts(services.runner, services.database).read(
        scope,
        { accountIds: [value.account] },
      );
      const accounts = facts.map((fact) => {
        if (fact.effectiveCutoff === null) throw new Error('Missing actual cutoff');
        return { accountId: fact.accountId, effectiveCutoff: fact.effectiveCutoff };
      });
      const repository = new DrizzleMessageReadRepository(services.runner, services.database);
      return repository.count(scope, plan, {
        command: {
          subjectId: subject,
          sessionId: randomUUID(),
          dialogGeneration: 0,
          expectedAssignmentVersion: 0,
          messageIds: [],
        },
        accounts,
      });
    },
  );
}

function readLocks(value: ReadScenario, subject: string): TransactionRequest['locks'] {
  return [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: value.tenantId,
      resourceId: value.tenantId,
      mode: 'shared',
    },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId: value.tenantId,
      resourceId: value.account,
      mode: 'shared',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: value.tenantId,
      resourceId: subject,
      mode: 'exclusive',
    },
  ];
}
