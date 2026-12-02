import { randomUUID } from 'node:crypto';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { openAccessFixture, type AccessFixture, type AccessScenario } from './access.js';
import { UserPolicyState } from './user-group-policy-state.js';
import { SessionFixtureState } from './session-state.js';
import { PostgresSessionStateReader } from '../../src/modules/messaging/infrastructure/persistence/session-state.query.js';
import { sessionPins, recordSessionClosure } from './session-closure.js';
export interface ReadCase {
  readonly auth: AccessScenario;
  readonly id: string;
  readonly groupId: string;
}
export interface ReadBound {
  readonly scope: TransactionScope;
  readonly proof: object;
  readonly context: object;
  readonly plan: object;
}
export class SessionReadFixture {
  readonly tenants: string[] = [];
  readonly reader: PostgresSessionStateReader;
  readonly policy: UserPolicyState;
  constructor(
    readonly access: AccessFixture,
    private readonly before: Readonly<Record<string, string>>,
  ) {
    const s = access.services;
    this.reader = new PostgresSessionStateReader(s.runner, s.database, s.facade, s.read);
    this.policy = new UserPolicyState(access);
  }
  async seed(): Promise<ReadCase> {
    const auth = await this.access.seed({ role: 'manager', actorOwner: false, targetOwner: true });
    this.tenants.push(auth.tenantId);
    const facts = await this.policy.seed(auth, { actorRole: 'manager', targetOwner: true });
    const groupId = facts.groupIds[0],
      accountId = facts.accountIds[0],
      id = randomUUID();
    if (!groupId || !accountId) throw new Error('Missing actual seed facts');
    await this.access.database.admin.query(
      "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,dialog_generation) VALUES($1,$2,'contact','Finite read scope',$3,7)",
      [id, auth.tenantId, groupId],
    );
    await this.access.database.admin.query(
      "INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,'[]'::jsonb)",
      [id, auth.tenantId],
    );
    await this.access.database.admin.query(
      "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity) VALUES($1,$2,$3,$4,($1::uuid)::text,'{}'::jsonb)",
      [randomUUID(), auth.tenantId, id, accountId],
    );
    return { auth, id, groupId };
  }
  async run<T>(
    record: ReadCase,
    mode: 'missing' | 'shared' | 'exclusive',
    work: (bound: ReadBound) => Promise<T>,
  ): Promise<T> {
    const s = this.access.services,
      proof = await s.authentication.verifyCookie(record.auth.cookie);
    const tenantId = record.auth.tenantId;
    return s.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId,
            resourceId: tenantId,
            mode: 'shared',
          },
          ...(mode === 'missing'
            ? []
            : [
                {
                  rank: 30 as const,
                  namespace: 'messaging-subject',
                  tenantId,
                  resourceId: record.id,
                  mode,
                },
              ]),
        ],
      },
      async (scope) => {
        const context = await s.facade.resolveCurrentContext(scope, {
          kind: 'local_cookie',
          proof,
        });
        return work({ scope, proof, context, plan: await s.read.create(scope, context) });
      },
    );
  }
  async close(): Promise<void> {
    const state = new SessionFixtureState(this.access.database.admin),
      failures: unknown[] = [];
    let cleanup: unknown = null;
    try {
      cleanup = await state.cleanup(this.tenants);
    } catch (error: unknown) {
      failures.push(error);
    }
    try {
      await this.policy.cleanup();
    } catch (error: unknown) {
      failures.push(error);
    }
    try {
      await this.access.close();
    } catch (error: unknown) {
      failures.push(error);
    }
    await recordSessionClosure(this.before, {
      kind: 'actualSQL-no-API-child',
      tenantIds: this.tenants,
      cleanup,
      apiChild: null,
      closeFailures: failures.length,
    });
    if (failures.length !== 0)
      throw new AggregateError(failures, 'Finite read fixture cleanup failed');
  }
}
export async function openSessionReadFixture(): Promise<SessionReadFixture> {
  const before = await sessionPins(),
    access = await openAccessFixture();
  return new SessionReadFixture(access, before);
}
