import { sql } from 'drizzle-orm';
import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';
import { z } from 'zod';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import { normalizeLocks } from '#platform/database/advisory-lock.adapter';
import { AccessContextResolver } from '../../src/modules/access/application/access-context.js';
import { deliveryLocalAuthentication } from './media-delivery-local-auth.js';
import {
  CurrentAccessFactsPort,
  type CurrentAccessFactsRequest,
} from '../../src/modules/access/application/access-policy.js';
import { DrizzleCurrentAccessFacts } from '../../src/modules/access/infrastructure/groups-policy-adapter.js';
import { CurrentRevocationFacade } from '../../src/modules/access/infrastructure/revocation-adapter.js';
import type {
  RevocationUse,
  CheckedRevocationAuthority,
} from '../../src/modules/access/application/revocation.js';
import {
  openMembershipHttpFixture,
  type MembershipHttpFixture,
  type MembershipHttpScenario,
} from './membership-http.js';

export type RevocationScenario = MembershipHttpScenario;
type RaceResult = Readonly<{
  events: readonly string[];
  held: 'fulfilled' | 'rejected';
  queued: 'fulfilled' | 'rejected';
  code: string | null;
}>;
export function gate(): Readonly<{ ready: Promise<void>; release: () => void }> {
  let release: () => void = () => {
    throw new Error('Uninitialized gate');
  };
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release };
}
function cookie(response: Response): string {
  const values = response.headers.getSetCookie().filter((value) => value.startsWith('mb_session='));
  const value = values[0]?.split(';')[0];
  if (!value || values.length !== 1) throw new Error('Missing unique local session cookie');
  return value;
}
function raw(scenario: RevocationScenario) {
  if (!scenario.cookie.startsWith('mb_session=')) throw new Error('Unexpected cookie format');
  return { ...scenario, cookie: scenario.cookie.slice('mb_session='.length) };
}
function contexts(http: MembershipHttpFixture): AccessContextResolver {
  const services = http.access.services;
  return new AccessContextResolver(
    services.runner,
    deliveryLocalAuthentication(services.authentication),
    services.identity,
    services.workspace,
  );
}
class FaultingFacts extends CurrentAccessFactsPort {
  constructor(private readonly http: MembershipHttpFixture) {
    super();
  }
  async find(scope: TransactionScope, request: CurrentAccessFactsRequest) {
    const services = this.http.access.services;
    await services.database
      .resolve(scope, { tenantId: scope.tenantId, actorId: request.userId })
      .execute(sql`SELECT 1/0`);
    return new DrizzleCurrentAccessFacts(services.runner, services.database).find(scope, request);
  }
}
export class RevocationFixture {
  readonly facade: CurrentRevocationFacade;
  readonly events: object[] = [];
  constructor(readonly http: MembershipHttpFixture) {
    this.facade = this.newFacade();
  }
  newFacade(): CurrentRevocationFacade {
    const services = this.http.access.services;
    return new CurrentRevocationFacade(
      contexts(this.http),
      new DrizzleCurrentAccessFacts(services.runner, services.database),
    );
  }
  faultFacade(): CurrentRevocationFacade {
    return new CurrentRevocationFacade(contexts(this.http), new FaultingFacts(this.http));
  }
  seed(options?: Parameters<MembershipHttpFixture['seed']>[0]): Promise<RevocationScenario> {
    return this.http.seed(options);
  }
  run<T>(
    scenario: RevocationScenario,
    work: (scope: TransactionScope, proof: object) => Promise<T>,
    mode: LockMode = 'shared',
  ): Promise<T> {
    return this.http.access.run(raw(scenario), mode, work);
  }
  capture(scenario: RevocationScenario, use: RevocationUse = 'http_read'): Promise<object> {
    return this.run(scenario, (scope, proof) =>
      this.facade.capture(scope, { kind: 'local_cookie', proof }, use),
    );
  }
  checkpoint(
    scenario: RevocationScenario,
    continuation: unknown,
    use: RevocationUse = 'http_read',
  ): Promise<CheckedRevocationAuthority> {
    return this.run(scenario, (scope) => this.facade.checkpoint(scope, continuation, use));
  }
  async change(
    scenario: RevocationScenario,
    statement: string,
    values: readonly unknown[] = [],
  ): Promise<void> {
    const admin = this.http.access.database.admin;
    const key = normalizeLocks(
      [
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId: scenario.tenantId,
          resourceId: scenario.tenantId,
          mode: 'exclusive',
        },
      ],
      scenario.tenantId,
    )[0];
    if (!key) throw new Error('Missing authority lock');
    await admin.query('BEGIN');
    try {
      await admin.query('SELECT pg_advisory_xact_lock($1,$2)', [key.first, key.second]);
      await admin.query(statement, [scenario.tenantId, ...values]);
      await admin.query('COMMIT');
    } finally {
      await admin.query('ROLLBACK');
    }
  }
  async login(scenario: RevocationScenario): Promise<RevocationScenario> {
    const bootstrap = await fetch(this.http.origin + '/api/v1/auth/bootstrap');
    const body = MessageBoxLocalBootstrapResponse.parse(await bootstrap.json());
    const bootstrapCookie = bootstrap.headers
      .getSetCookie()
      .find((value) => value.startsWith('mb_auth_bootstrap='))
      ?.split(';')[0];
    if (!bootstrapCookie) throw new Error('Missing bootstrap cookie');
    const response = await fetch(this.http.origin + '/api/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://memberships.example.invalid',
        cookie: bootstrapCookie,
        'x-csrf-token': body.csrfToken,
      },
      body: JSON.stringify({
        tenantId: scenario.tenantId,
        email: scenario.actorId + '@example.invalid',
        password: 'synthetic-access-password',
      }),
    });
    if (response.status !== 200) throw new Error('Synthetic current login failed');
    const session = MessageBoxLocalSessionResponse.parse(await response.json());
    if (session.state !== 'authenticated') throw new Error('Missing current session');
    return { ...scenario, cookie: cookie(response), csrf: session.csrfToken };
  }
  logout(scenario: RevocationScenario): Promise<Response> {
    return fetch(this.http.origin + '/api/v1/auth/logout', {
      method: 'POST',
      headers: this.http.headers(scenario),
      body: '{}',
    });
  }
  current(scenario: RevocationScenario): Promise<Response> {
    return fetch(this.http.origin + '/api/v1/access/current', {
      headers: { cookie: scenario.cookie },
    });
  }
  private connection(scope: TransactionScope, proof: object) {
    const services = this.http.access.services;
    return services.database.resolve(scope, services.authentication.resolve(proof));
  }
  async waitForWaiter(blocker: number): Promise<void> {
    let previous: string | undefined;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const result = await this.http.access.database.admin.query<{ attempted: string }>(
        "SELECT query_start::text AS attempted FROM pg_stat_activity WHERE application_name=$2 AND pid<>$1 AND state='idle in transaction' AND query LIKE 'SELECT pg_try_advisory%' AND EXISTS(SELECT 1 FROM pg_locks WHERE pid=$1 AND locktype='advisory' AND granted)",
        [blocker, this.http.access.applicationName],
      );
      const attempted = result.rows[0]?.attempted;
      if (attempted !== undefined && previous !== undefined && attempted !== previous) return;
      if (attempted !== undefined) previous = attempted;
      await this.http.access.database.admin.query('SELECT pg_sleep(0.01)');
    }
    throw new Error('No repeated actual authority-lock attempts observed');
  }
  private async applyRace(
    input: Readonly<{ kind: 'read' | 'revoke'; scope: TransactionScope; proof: object }>,
    state: Readonly<{ continuation: object; events: string[] }>,
  ): Promise<void> {
    if (input.kind === 'read') {
      const current = await this.facade.checkpoint(input.scope, state.continuation, 'http_read');
      state.events.push('read:' + String(current.accessRevision));
      return;
    }
    await this.connection(input.scope, input.proof).execute(
      sql`UPDATE access.authority_revisions SET access_revision=access_revision+1 WHERE tenant_id=${input.scope.tenantId}`,
    );
    state.events.push('revoke');
  }
  async race(
    scenario: RevocationScenario,
    continuation: object,
    first: 'read' | 'revoke',
  ): Promise<RaceResult> {
    const entered = gate();
    const release = gate();
    const events: string[] = [];
    let blocker = 0;
    const held = this.run(
      scenario,
      async (scope, proof) => {
        const result = await this.connection(scope, proof).execute(
          sql`SELECT pg_backend_pid() AS pid`,
        );
        blocker = z.number().parse(result.rows[0]?.['pid']);
        await this.applyRace({ kind: first, scope, proof }, { continuation, events });
        entered.release();
        await release.ready;
      },
      first === 'read' ? 'shared' : 'exclusive',
    );
    await Promise.race([
      entered.ready,
      held.then(() => {
        throw new Error('Held transaction ended before its barrier');
      }),
    ]);
    const queued = this.run(
      scenario,
      (scope, proof) =>
        this.applyRace(
          { kind: first === 'read' ? 'revoke' : 'read', scope, proof },
          { continuation, events },
        ),
      first === 'read' ? 'exclusive' : 'shared',
    );
    const outcomes = Promise.allSettled([held, queued]);
    try {
      await this.waitForWaiter(blocker);
    } finally {
      release.release();
    }
    return this.raceResult({ scenario, first, blocker, events }, await outcomes);
  }
  private raceResult(
    context: Readonly<{
      scenario: RevocationScenario;
      first: 'read' | 'revoke';
      blocker: number;
      events: readonly string[];
    }>,
    settled: readonly [PromiseSettledResult<void>, PromiseSettledResult<void>],
  ): RaceResult {
    const second = settled[1];
    const code =
      second.status === 'rejected'
        ? z.object({ code: z.string() }).parse(second.reason).code
        : null;
    const outcome = {
      events: context.events,
      held: settled[0].status,
      queued: second.status,
      code,
    };
    this.events.push({
      tenantId: context.scenario.tenantId,
      first: context.first,
      blocker: context.blocker,
      ...outcome,
    });
    return outcome;
  }
  close(): Promise<void> {
    return this.http.close();
  }
}
export async function openRevocationFixture(): Promise<RevocationFixture> {
  return new RevocationFixture(await openMembershipHttpFixture());
}
