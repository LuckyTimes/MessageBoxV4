import { contactGroupGrants } from './contact-group-grants.js';
import { spawnSync } from 'node:child_process';
import type { ContactCard } from '../../src/modules/messaging/application/contact.facade.js';
import { randomUUID } from 'node:crypto';
import { AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import { openAccessFixture, type AccessFixture, type AccessScenario } from './access.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import { CreateContactOperation } from '../../src/modules/messaging/application/create-contact.operation.js';
import { CurrentContactFacade } from '../../src/modules/messaging/application/current-contact.facade.js';
import { PostgresContactCardReader } from '../../src/modules/messaging/infrastructure/persistence/contact-card.query.js';
import { DrizzleContactRepository } from '../../src/modules/messaging/infrastructure/persistence/drizzle-contact.repository.js';

export type CardScenario = AccessScenario & Readonly<{ groupId: string }>;
interface CardSeed {
  readonly groupId?: string | null;
  readonly kind?: 'contact' | 'conversation';
  readonly phones?: unknown;
}
interface FenceOptions {
  readonly subject?: LockMode | 'none';
  readonly tenant?: LockMode;
}
export class ContactFacadeFixture {
  private readonly tenants: string[] = [];
  private readonly creation: CreateContactOperation;
  readonly facade: CurrentContactFacade;

  constructor(readonly access: AccessFixture) {
    const services = access.services;
    this.creation = new CreateContactOperation(
      services.facade,
      contactGroupGrants(services),
      new DrizzleContactRepository(services.runner, services.database),
      new RecordEventUseCase(services.runner, new DrizzleAuditRepository(services.database)),
    );
    this.facade = this.withReads(services.read);
  }
  withReads(reads: AccessReadFacade): CurrentContactFacade {
    const services = this.access.services;
    return new CurrentContactFacade(
      services.authentication,
      this.creation,
      new PostgresContactCardReader(services.runner, services.database, services.facade, reads),
    );
  }
  async seed(role: 'tenant_admin' | 'manager' = 'manager'): Promise<CardScenario> {
    const scenario = await this.access.seed({ role, actorOwner: false });
    this.tenants.push(scenario.tenantId);
    return { ...scenario, groupId: await this.group(scenario) };
  }
  async group(scenario: AccessScenario, eligible = true): Promise<string> {
    const id = randomUUID();
    await this.access.database.admin.query(
      'INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,$3)',
      [id, scenario.tenantId, id],
    );
    if (eligible)
      await this.access.database.admin.query(
        'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
        [randomUUID(), scenario.tenantId, scenario.actorId, id],
      );
    return id;
  }
  async contact(scenario: CardScenario, options: CardSeed = {}): Promise<string> {
    const id = randomUUID();
    const kind = options.kind ?? 'contact';
    const groupId = options.groupId === undefined ? scenario.groupId : options.groupId;
    await this.access.database.admin.query(
      'INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,version) VALUES($1,$2,$3,$4,$5,7)',
      [id, scenario.tenantId, kind, 'Card ' + id, groupId],
    );
    if (kind === 'contact')
      await this.access.database.admin.query(
        'INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,$3::jsonb)',
        [
          id,
          scenario.tenantId,
          JSON.stringify(
            options.phones === undefined ? ['+123', { label: ['+456'] }] : options.phones,
          ),
        ],
      );
    return id;
  }
  async conversation(scenario: CardScenario, subjectId: string): Promise<void> {
    const accountId = randomUUID();
    await this.access.database.admin.query(
      "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$5,'{}'::jsonb,'direct')",
      [randomUUID(), scenario.tenantId, subjectId, accountId, randomUUID()],
    );
    await this.access.database.admin.query(
      'INSERT INTO access.account_assignment_states(id,tenant_id,account_id) VALUES($1,$2,$3)',
      [randomUUID(), scenario.tenantId, accountId],
    );
    await this.access.database.admin.query(
      'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) VALUES($1,$2,$3,$4)',
      [randomUUID(), scenario.tenantId, accountId, scenario.groupId],
    );
  }
  async run<T>(
    scenario: AccessScenario,
    subjectId: string,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
    options: FenceOptions = {},
  ): Promise<T> {
    const proof = await this.access.services.authentication.verifyCookie(scenario.cookie);
    const subject = options.subject ?? 'shared';
    return this.access.services.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: scenario.tenantId,
            resourceId: scenario.tenantId,
            mode: options.tenant ?? 'shared',
          },
          ...(subject === 'none'
            ? []
            : [
                {
                  rank: 30 as const,
                  namespace: 'messaging-subject',
                  tenantId: scenario.tenantId,
                  resourceId: subjectId,
                  mode: subject,
                },
              ]),
        ],
      },
      (scope) => work(scope, proof),
    );
  }
  async plan(scope: TransactionScope, proof: object): Promise<object> {
    const context = await this.access.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    return this.access.services.read.create(scope, context);
  }
  find(scenario: AccessScenario, id: string): Promise<ContactCard | null> {
    return this.run(scenario, id, async (scope, proof) =>
      this.facade.find(scope, await this.plan(scope, proof), id),
    );
  }
  async counts(
    scenario: AccessScenario,
    id: string,
  ): Promise<Readonly<{ subjects: number; contacts: number; audit: number }> | undefined> {
    const result = await this.access.database.admin.query<{
      subjects: number;
      contacts: number;
      audit: number;
    }>(
      'SELECT (SELECT count(*)::int FROM messaging.subjects WHERE tenant_id=$1 AND id=$2) AS subjects,(SELECT count(*)::int FROM messaging.contacts WHERE tenant_id=$1 AND id=$2) AS contacts,(SELECT count(*)::int FROM audit.events WHERE tenant_id=$1 AND entity_id=$2) AS audit',
      [scenario.tenantId, id],
    );
    return result.rows[0];
  }
  compiledFind(scenario: AccessScenario, contactId: string): unknown {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', compiledProbe], {
      cwd: new URL('../../', import.meta.url),
      env: {
        NODE_ENV: 'test',
        PORT: '3000',
        CORS_ORIGINS: '',
        DATABASE_URL: this.access.database.runtimeUrl,
      },
      input: JSON.stringify({ cookie: scenario.cookie, contactId }),
      encoding: 'utf8',
      timeout: 15000,
      maxBuffer: 65536,
      killSignal: 'SIGKILL',
    });
    if (result.error) throw new Error('Compiled DI child failed: ' + result.error.name);
    if (result.status !== 0)
      throw new Error('Compiled DI probe failed: ' + result.stderr.slice(0, 1000));
    const value: unknown = JSON.parse(result.stdout);
    return value;
  }
  async close(): Promise<void> {
    for (const table of ['messaging.conversations', 'messaging.contacts', 'messaging.subjects'])
      await this.access.database.admin.query(
        'DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [this.tenants],
      );
    await this.access.close();
  }
}
export async function openContactFacadeFixture(): Promise<ContactFacadeFixture> {
  return new ContactFacadeFixture(await openAccessFixture());
}
/** The first read is genuine; the hook runs only at the post-SQL authority boundary. */
export class AfterCardQueryRead extends AccessReadFacade {
  private calls = 0;
  constructor(
    private readonly original: AccessReadFacade,
    private readonly afterQuery: (scope: TransactionScope) => Promise<void>,
  ) {
    super();
  }
  create(scope: TransactionScope, context: unknown): Promise<object> {
    return this.original.create(scope, context);
  }
  async revalidate(scope: TransactionScope, plan: unknown): Promise<CheckedAccessReadPlan> {
    this.calls += 1;
    if (this.calls === 2) await this.afterQuery(scope);
    return this.original.revalidate(scope, plan);
  }
}

const compiledProbe = String.raw`import { NestFactory } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import { MessagingModule } from './dist/modules/messaging/messaging.module.js';
import { ContactFacade } from './dist/modules/messaging/application/contact.facade.js';
import { LocalAuthenticationFacade } from './dist/modules/identity/index.js';
import { AccessFacade, AccessReadFacade } from './dist/modules/access/index.js';
import { TransactionRunner } from './dist/platform/database/transaction-runner.js';
let app;
try {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  app = await NestFactory.createApplicationContext(MessagingModule, { logger: false, abortOnError: false });
  const auth = app.get(LocalAuthenticationFacade), runner = app.get(TransactionRunner);
  const facade = app.get(ContactFacade), access = app.get(AccessFacade), reads = app.get(AccessReadFacade);
  const proof = await auth.verifyCookie(input.cookie), binding = auth.resolve(proof);
  const card = await runner.run({
    admission: proof, operationId: randomUUID(),
    locks: [
      { rank: 10, namespace: 'tenant-authority', tenantId: binding.tenantId, resourceId: binding.tenantId, mode: 'shared' },
      { rank: 30, namespace: 'messaging-subject', tenantId: binding.tenantId, resourceId: input.contactId, mode: 'shared' },
    ],
  }, async (scope) => {
    const context = await access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    return facade.find(scope, await reads.create(scope, context), input.contactId);
  });
  process.stdout.write(JSON.stringify({ status: 'PASS', card }) + '\n');
} catch (error) {
  process.stderr.write(JSON.stringify({ name: error?.name, code: error?.code }) + '\n');
  process.exitCode = 1;
} finally {
  await app?.close();
}`;
